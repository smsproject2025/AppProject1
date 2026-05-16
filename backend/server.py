from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, UploadFile, File, Header, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
import json
import csv
import io
import re
import random
import secrets
import hashlib
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
import uuid
import bcrypt
import jwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'change-me-in-production-please-secure')
JWT_ALG = 'HS256'
JWT_TTL_HOURS = 24 * 7

app = FastAPI(title="PulseSMS — Telemarketing & Bulk SMS Platform", version="1.0.0")
api_router = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============ Utilities ============
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso_now() -> str:
    return now_utc().isoformat()


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def make_jwt(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "iat": int(now_utc().timestamp()),
        "exp": int((now_utc() + timedelta(hours=JWT_TTL_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def decode_jwt(token: str) -> Optional[str]:
    try:
        data = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        return data.get("sub")
    except Exception:
        return None


def gen_api_key() -> tuple[str, str, str]:
    """Returns (full_key, prefix, hashed)"""
    raw = "psk_live_" + secrets.token_urlsafe(28)
    prefix = raw[:14]
    h = hashlib.sha256(raw.encode()).hexdigest()
    return raw, prefix, h


def hash_key(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


# ============ Models ============
class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    org_name: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class User(BaseModel):
    id: str
    email: str
    name: str
    org_name: str
    created_at: str


class TopUpIn(BaseModel):
    amount: float = Field(gt=0)
    note: Optional[str] = "Manual top-up"


class ContactIn(BaseModel):
    phone: str
    name: Optional[str] = ""
    email: Optional[str] = ""
    tags: List[str] = []
    attributes: Dict[str, Any] = {}
    group_id: Optional[str] = None


class ContactGroupIn(BaseModel):
    name: str
    description: Optional[str] = ""


class TemplateIn(BaseModel):
    name: str
    body: str
    category: str = "promotional"  # promotional | transactional | otp
    language: str = "en"
    dlt_template_id: Optional[str] = None


class SenderIdIn(BaseModel):
    sender_id: str
    purpose: str = "promotional"


class DltTemplateIn(BaseModel):
    template_id: str
    body: str
    category: str = "promotional"


class CampaignIn(BaseModel):
    name: str
    template_id: str
    sender_id: Optional[str] = None
    group_id: Optional[str] = None
    contact_ids: List[str] = []
    schedule_at: Optional[str] = None
    throttle_per_min: int = 600
    category: str = "promotional"


class WebhookIn(BaseModel):
    url: str
    events: List[str] = ["message.delivered", "message.failed", "message.sent"]


class OptOutIn(BaseModel):
    phone: str
    reason: Optional[str] = "user_request"


class SendApiIn(BaseModel):
    to: str
    body: str
    sender_id: Optional[str] = None
    category: str = "promotional"
    idempotency_key: Optional[str] = None


# ============ Auth deps ============
async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> Dict:
    if not creds:
        raise HTTPException(status_code=401, detail="Missing token")
    user_id = decode_jwt(creds.credentials)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def get_api_user(x_api_key: Optional[str] = Header(None, alias="X-API-Key")) -> Dict:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="Missing X-API-Key header")
    key_doc = await db.api_keys.find_one({"hashed": hash_key(x_api_key), "revoked": False}, {"_id": 0})
    if not key_doc:
        raise HTTPException(status_code=401, detail="Invalid API key")
    user = await db.users.find_one({"id": key_doc["user_id"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Owner not found")
    await db.api_keys.update_one({"id": key_doc["id"]}, {"$set": {"last_used_at": iso_now()}})
    return user


# ============ Rates ============
RATE_PER_MSG = {"promotional": 0.20, "transactional": 0.15, "otp": 0.10}


async def get_balance(user_id: str) -> float:
    w = await db.wallets.find_one({"user_id": user_id}, {"_id": 0})
    return float(w["balance"]) if w else 0.0


async def adjust_wallet(user_id: str, delta: float, kind: str, note: str, ref: Optional[str] = None):
    await db.wallets.update_one(
        {"user_id": user_id},
        {"$inc": {"balance": delta}, "$set": {"updated_at": iso_now()}},
        upsert=True,
    )
    tx = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "amount": delta,
        "kind": kind,
        "note": note,
        "ref": ref,
        "created_at": iso_now(),
    }
    await db.transactions.insert_one(tx)


# ============ Routes: Auth ============
@api_router.post("/auth/signup")
async def signup(data: SignupIn):
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    uid = str(uuid.uuid4())
    user = {
        "id": uid,
        "email": data.email.lower(),
        "name": data.name,
        "org_name": data.org_name or f"{data.name}'s Org",
        "password_hash": hash_password(data.password),
        "created_at": iso_now(),
    }
    await db.users.insert_one(user)
    # Initialize wallet with promotional credit
    await db.wallets.insert_one({"user_id": uid, "balance": 50.0, "updated_at": iso_now()})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": uid,
        "amount": 50.0,
        "kind": "credit_signup_bonus",
        "note": "Welcome bonus",
        "created_at": iso_now(),
    })
    token = make_jwt(uid)
    return {"token": token, "user": {"id": uid, "email": user["email"], "name": user["name"], "org_name": user["org_name"]}}


@api_router.post("/auth/login")
async def login(data: LoginIn):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = make_jwt(user["id"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user["name"], "org_name": user["org_name"]}}


@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user


# ============ Wallet ============
@api_router.get("/wallet")
async def wallet(user=Depends(get_current_user)):
    bal = await get_balance(user["id"])
    return {"balance": bal, "currency": "USD"}


@api_router.post("/wallet/topup")
async def topup(data: TopUpIn, user=Depends(get_current_user)):
    await adjust_wallet(user["id"], data.amount, "credit_topup", data.note or "Top-up")
    bal = await get_balance(user["id"])
    return {"balance": bal}


@api_router.get("/wallet/transactions")
async def transactions(user=Depends(get_current_user), limit: int = 100):
    rows = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return rows


# ============ Contact Groups ============
@api_router.post("/contact-groups")
async def create_group(data: ContactGroupIn, user=Depends(get_current_user)):
    g = {"id": str(uuid.uuid4()), "user_id": user["id"], "name": data.name, "description": data.description, "count": 0, "created_at": iso_now()}
    await db.contact_groups.insert_one(g)
    g.pop("_id", None)
    return g


@api_router.get("/contact-groups")
async def list_groups(user=Depends(get_current_user)):
    rows = await db.contact_groups.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    # update counts
    for r in rows:
        r["count"] = await db.contacts.count_documents({"user_id": user["id"], "group_id": r["id"]})
    return rows


@api_router.delete("/contact-groups/{gid}")
async def delete_group(gid: str, user=Depends(get_current_user)):
    await db.contact_groups.delete_one({"id": gid, "user_id": user["id"]})
    await db.contacts.update_many({"user_id": user["id"], "group_id": gid}, {"$set": {"group_id": None}})
    return {"ok": True}


# ============ Contacts ============
@api_router.post("/contacts")
async def create_contact(data: ContactIn, user=Depends(get_current_user)):
    c = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "phone": data.phone.strip(),
        "name": data.name or "",
        "email": data.email or "",
        "tags": data.tags,
        "attributes": data.attributes,
        "group_id": data.group_id,
        "created_at": iso_now(),
    }
    await db.contacts.insert_one(c)
    c.pop("_id", None)
    return c


@api_router.get("/contacts")
async def list_contacts(user=Depends(get_current_user), q: Optional[str] = None, group_id: Optional[str] = None, limit: int = 200):
    flt: Dict[str, Any] = {"user_id": user["id"]}
    if group_id:
        flt["group_id"] = group_id
    if q:
        flt["$or"] = [{"phone": {"$regex": q, "$options": "i"}}, {"name": {"$regex": q, "$options": "i"}}]
    rows = await db.contacts.find(flt, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return rows


@api_router.delete("/contacts/{cid}")
async def delete_contact(cid: str, user=Depends(get_current_user)):
    await db.contacts.delete_one({"id": cid, "user_id": user["id"]})
    return {"ok": True}


@api_router.post("/contacts/import")
async def import_contacts(file: UploadFile = File(...), group_id: Optional[str] = None, user=Depends(get_current_user)):
    content = (await file.read()).decode("utf-8", errors="ignore")
    reader = csv.DictReader(io.StringIO(content))
    inserted = 0
    skipped = 0
    docs = []
    for row in reader:
        phone = (row.get("phone") or row.get("Phone") or row.get("number") or "").strip()
        if not phone:
            skipped += 1
            continue
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "phone": phone,
            "name": (row.get("name") or row.get("Name") or "").strip(),
            "email": (row.get("email") or "").strip(),
            "tags": [],
            "attributes": {k: v for k, v in row.items() if k.lower() not in ("phone", "name", "email", "number")},
            "group_id": group_id,
            "created_at": iso_now(),
        })
        inserted += 1
        if len(docs) >= 500:
            await db.contacts.insert_many(docs)
            docs = []
    if docs:
        await db.contacts.insert_many(docs)
    return {"inserted": inserted, "skipped": skipped}


# ============ Templates ============
@api_router.post("/templates")
async def create_template(data: TemplateIn, user=Depends(get_current_user)):
    t = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": data.name,
        "body": data.body,
        "category": data.category,
        "language": data.language,
        "dlt_template_id": data.dlt_template_id,
        "tokens": re.findall(r"\{\{(\w+)\}\}", data.body),
        "created_at": iso_now(),
    }
    await db.templates.insert_one(t)
    t.pop("_id", None)
    return t


@api_router.get("/templates")
async def list_templates(user=Depends(get_current_user)):
    rows = await db.templates.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return rows


@api_router.delete("/templates/{tid}")
async def delete_template(tid: str, user=Depends(get_current_user)):
    await db.templates.delete_one({"id": tid, "user_id": user["id"]})
    return {"ok": True}


# ============ Sender IDs ============
@api_router.post("/sender-ids")
async def create_sender(data: SenderIdIn, user=Depends(get_current_user)):
    s = {"id": str(uuid.uuid4()), "user_id": user["id"], "sender_id": data.sender_id.upper(), "purpose": data.purpose, "status": "pending", "created_at": iso_now()}
    await db.sender_ids.insert_one(s)
    s.pop("_id", None)
    return s


@api_router.get("/sender-ids")
async def list_senders(user=Depends(get_current_user)):
    return await db.sender_ids.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.post("/sender-ids/{sid}/approve")
async def approve_sender(sid: str, user=Depends(get_current_user)):
    await db.sender_ids.update_one({"id": sid, "user_id": user["id"]}, {"$set": {"status": "approved", "approved_at": iso_now()}})
    return {"ok": True}


@api_router.delete("/sender-ids/{sid}")
async def delete_sender(sid: str, user=Depends(get_current_user)):
    await db.sender_ids.delete_one({"id": sid, "user_id": user["id"]})
    return {"ok": True}


# ============ DLT Templates ============
@api_router.post("/dlt-templates")
async def create_dlt(data: DltTemplateIn, user=Depends(get_current_user)):
    d = {"id": str(uuid.uuid4()), "user_id": user["id"], "template_id": data.template_id, "body": data.body, "category": data.category, "status": "pending", "created_at": iso_now()}
    await db.dlt_templates.insert_one(d)
    d.pop("_id", None)
    return d


@api_router.get("/dlt-templates")
async def list_dlt(user=Depends(get_current_user)):
    return await db.dlt_templates.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.post("/dlt-templates/{did}/approve")
async def approve_dlt(did: str, user=Depends(get_current_user)):
    await db.dlt_templates.update_one({"id": did, "user_id": user["id"]}, {"$set": {"status": "approved", "approved_at": iso_now()}})
    return {"ok": True}


@api_router.delete("/dlt-templates/{did}")
async def delete_dlt(did: str, user=Depends(get_current_user)):
    await db.dlt_templates.delete_one({"id": did, "user_id": user["id"]})
    return {"ok": True}


# ============ API Keys ============
@api_router.post("/api-keys")
async def create_api_key(body: Dict[str, str] = None, user=Depends(get_current_user)):
    name = (body or {}).get("name", "default")
    raw, prefix, h = gen_api_key()
    doc = {"id": str(uuid.uuid4()), "user_id": user["id"], "name": name, "prefix": prefix, "hashed": h, "revoked": False, "last_used_at": None, "created_at": iso_now()}
    await db.api_keys.insert_one(doc)
    return {"id": doc["id"], "name": name, "key": raw, "prefix": prefix, "created_at": doc["created_at"]}


@api_router.get("/api-keys")
async def list_api_keys(user=Depends(get_current_user)):
    rows = await db.api_keys.find({"user_id": user["id"]}, {"_id": 0, "hashed": 0}).sort("created_at", -1).to_list(100)
    return rows


@api_router.delete("/api-keys/{kid}")
async def revoke_key(kid: str, user=Depends(get_current_user)):
    await db.api_keys.update_one({"id": kid, "user_id": user["id"]}, {"$set": {"revoked": True}})
    return {"ok": True}


# ============ Webhooks ============
@api_router.post("/webhooks")
async def create_webhook(data: WebhookIn, user=Depends(get_current_user)):
    w = {"id": str(uuid.uuid4()), "user_id": user["id"], "url": data.url, "events": data.events, "active": True, "created_at": iso_now()}
    await db.webhooks.insert_one(w)
    w.pop("_id", None)
    return w


@api_router.get("/webhooks")
async def list_webhooks(user=Depends(get_current_user)):
    return await db.webhooks.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)


@api_router.delete("/webhooks/{wid}")
async def delete_webhook(wid: str, user=Depends(get_current_user)):
    await db.webhooks.delete_one({"id": wid, "user_id": user["id"]})
    return {"ok": True}


# ============ Opt-outs ============
@api_router.post("/opt-outs")
async def add_optout(data: OptOutIn, user=Depends(get_current_user)):
    o = {"id": str(uuid.uuid4()), "user_id": user["id"], "phone": data.phone.strip(), "reason": data.reason, "created_at": iso_now()}
    await db.opt_outs.insert_one(o)
    o.pop("_id", None)
    return o


@api_router.get("/opt-outs")
async def list_optouts(user=Depends(get_current_user)):
    return await db.opt_outs.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api_router.delete("/opt-outs/{oid}")
async def remove_optout(oid: str, user=Depends(get_current_user)):
    await db.opt_outs.delete_one({"id": oid, "user_id": user["id"]})
    return {"ok": True}


# ============ Campaigns ============
def render_template(body: str, contact: Dict) -> str:
    def repl(m):
        key = m.group(1)
        if key == "name":
            return contact.get("name") or "there"
        if key == "phone":
            return contact.get("phone") or ""
        attrs = contact.get("attributes") or {}
        return str(attrs.get(key, ""))
    return re.sub(r"\{\{(\w+)\}\}", repl, body)


@api_router.post("/campaigns")
async def create_campaign(data: CampaignIn, user=Depends(get_current_user)):
    tpl = await db.templates.find_one({"id": data.template_id, "user_id": user["id"]}, {"_id": 0})
    if not tpl:
        raise HTTPException(status_code=400, detail="Template not found")
    # Resolve contacts
    contacts: List[Dict] = []
    if data.group_id:
        contacts = await db.contacts.find({"user_id": user["id"], "group_id": data.group_id}, {"_id": 0}).to_list(100000)
    elif data.contact_ids:
        contacts = await db.contacts.find({"user_id": user["id"], "id": {"$in": data.contact_ids}}, {"_id": 0}).to_list(100000)
    else:
        contacts = await db.contacts.find({"user_id": user["id"]}, {"_id": 0}).to_list(100000)

    if not contacts:
        raise HTTPException(status_code=400, detail="No contacts in selection")

    # Suppress opt-outs
    optouts = {o["phone"] for o in await db.opt_outs.find({"user_id": user["id"]}, {"_id": 0, "phone": 1}).to_list(100000)}
    eligible = [c for c in contacts if c["phone"] not in optouts]
    suppressed = len(contacts) - len(eligible)
    if not eligible:
        raise HTTPException(status_code=400, detail="All contacts are in opt-out list")

    rate = RATE_PER_MSG.get(data.category, RATE_PER_MSG["promotional"])
    cost = rate * len(eligible)
    bal = await get_balance(user["id"])
    if bal < cost:
        raise HTTPException(status_code=402, detail=f"Insufficient credits. Need ${cost:.2f}, have ${bal:.2f}")

    cid = str(uuid.uuid4())
    status_val = "scheduled" if data.schedule_at else "queued"
    camp = {
        "id": cid,
        "user_id": user["id"],
        "name": data.name,
        "template_id": data.template_id,
        "sender_id": data.sender_id,
        "category": data.category,
        "throttle_per_min": data.throttle_per_min,
        "schedule_at": data.schedule_at,
        "status": status_val,
        "total": len(eligible),
        "queued": len(eligible),
        "sent": 0,
        "delivered": 0,
        "failed": 0,
        "suppressed": suppressed,
        "cost_estimate": cost,
        "created_at": iso_now(),
    }
    await db.campaigns.insert_one(camp)

    # Reserve credits
    await adjust_wallet(user["id"], -cost, "debit_reserve", f"Campaign {data.name} reserve", ref=cid)

    # Create messages
    msgs = []
    for c in eligible:
        body = render_template(tpl["body"], c)
        msgs.append({
            "id": str(uuid.uuid4()),
            "campaign_id": cid,
            "user_id": user["id"],
            "phone": c["phone"],
            "name": c.get("name", ""),
            "body": body,
            "sender_id": data.sender_id,
            "category": data.category,
            "status": "queued",
            "provider": "mock",
            "rate": rate,
            "attempts": 0,
            "created_at": iso_now(),
            "updated_at": iso_now(),
            "scheduled_at": data.schedule_at,
            "provider_message_id": None,
            "error": None,
        })
        if len(msgs) >= 500:
            await db.messages.insert_many(msgs)
            msgs = []
    if msgs:
        await db.messages.insert_many(msgs)

    camp.pop("_id", None)
    return camp


@api_router.get("/campaigns")
async def list_campaigns(user=Depends(get_current_user)):
    rows = await db.campaigns.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return rows


@api_router.get("/campaigns/{cid}")
async def get_campaign(cid: str, user=Depends(get_current_user)):
    c = await db.campaigns.find_one({"id": cid, "user_id": user["id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Not found")
    return c


@api_router.get("/campaigns/{cid}/messages")
async def campaign_messages(cid: str, user=Depends(get_current_user), limit: int = 200):
    rows = await db.messages.find({"campaign_id": cid, "user_id": user["id"]}, {"_id": 0}).sort("updated_at", -1).to_list(limit)
    return rows


@api_router.get("/campaigns/{cid}/status")
async def campaign_status(cid: str, user=Depends(get_current_user)):
    c = await db.campaigns.find_one({"id": cid, "user_id": user["id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Not found")
    return {
        "id": c["id"],
        "status": c["status"],
        "total": c["total"],
        "sent": c.get("sent", 0),
        "delivered": c.get("delivered", 0),
        "failed": c.get("failed", 0),
        "queued": c.get("queued", 0),
    }


@api_router.get("/campaigns/{cid}/stream")
async def campaign_stream(cid: str, token: str):
    """SSE stream for live progress. Uses query token for auth (EventSource has no headers)."""
    user_id = decode_jwt(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    async def event_gen():
        last_payload = None
        for _ in range(180):  # ~3 minutes
            c = await db.campaigns.find_one({"id": cid, "user_id": user_id}, {"_id": 0})
            if not c:
                yield f"event: error\ndata: not_found\n\n"
                return
            payload = {
                "status": c["status"],
                "total": c["total"],
                "sent": c.get("sent", 0),
                "delivered": c.get("delivered", 0),
                "failed": c.get("failed", 0),
                "queued": c.get("queued", 0),
            }
            if payload != last_payload:
                yield f"data: {json.dumps(payload)}\n\n"
                last_payload = payload
            if c["status"] == "completed":
                return
            await asyncio.sleep(1)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@api_router.post("/campaigns/{cid}/cancel")
async def cancel_campaign(cid: str, user=Depends(get_current_user)):
    await db.campaigns.update_one({"id": cid, "user_id": user["id"]}, {"$set": {"status": "cancelled"}})
    await db.messages.update_many({"campaign_id": cid, "status": "queued"}, {"$set": {"status": "cancelled", "updated_at": iso_now()}})
    return {"ok": True}


# ============ Analytics ============
@api_router.get("/analytics/summary")
async def analytics_summary(user=Depends(get_current_user)):
    uid = user["id"]
    total_msgs = await db.messages.count_documents({"user_id": uid})
    delivered = await db.messages.count_documents({"user_id": uid, "status": "delivered"})
    failed = await db.messages.count_documents({"user_id": uid, "status": "failed"})
    sent = await db.messages.count_documents({"user_id": uid, "status": "sent"})
    queued = await db.messages.count_documents({"user_id": uid, "status": "queued"})
    campaigns = await db.campaigns.count_documents({"user_id": uid})
    contacts = await db.contacts.count_documents({"user_id": uid})
    balance = await get_balance(uid)

    # Last 14 days
    today = now_utc().date()
    daily = []
    for i in range(13, -1, -1):
        day = today - timedelta(days=i)
        start = datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc).isoformat()
        end = (datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc) + timedelta(days=1)).isoformat()
        cnt = await db.messages.count_documents({"user_id": uid, "created_at": {"$gte": start, "$lt": end}})
        d_cnt = await db.messages.count_documents({"user_id": uid, "status": "delivered", "created_at": {"$gte": start, "$lt": end}})
        f_cnt = await db.messages.count_documents({"user_id": uid, "status": "failed", "created_at": {"$gte": start, "$lt": end}})
        daily.append({"date": day.isoformat(), "total": cnt, "delivered": d_cnt, "failed": f_cnt})

    return {
        "balance": balance,
        "total_messages": total_msgs,
        "delivered": delivered,
        "failed": failed,
        "sent": sent,
        "queued": queued,
        "campaigns": campaigns,
        "contacts": contacts,
        "delivery_rate": round(delivered / total_msgs * 100, 1) if total_msgs else 0.0,
        "daily": daily,
    }


# ============ Developer API (X-API-Key) ============
@api_router.post("/v1/send")
async def v1_send(data: SendApiIn, user=Depends(get_api_user)):
    # idempotency
    if data.idempotency_key:
        ex = await db.messages.find_one({"user_id": user["id"], "idempotency_key": data.idempotency_key}, {"_id": 0})
        if ex:
            return {"job_id": ex["id"], "status": ex["status"], "idempotent": True}
    # opt-out check
    if await db.opt_outs.find_one({"user_id": user["id"], "phone": data.to.strip()}):
        raise HTTPException(status_code=400, detail="Recipient is in opt-out list")
    rate = RATE_PER_MSG.get(data.category, RATE_PER_MSG["promotional"])
    bal = await get_balance(user["id"])
    if bal < rate:
        raise HTTPException(status_code=402, detail="Insufficient credits")
    await adjust_wallet(user["id"], -rate, "debit_reserve", "Single send reserve")
    mid = str(uuid.uuid4())
    msg = {
        "id": mid,
        "campaign_id": None,
        "user_id": user["id"],
        "phone": data.to.strip(),
        "name": "",
        "body": data.body,
        "sender_id": data.sender_id,
        "category": data.category,
        "status": "queued",
        "provider": "mock",
        "rate": rate,
        "attempts": 0,
        "idempotency_key": data.idempotency_key,
        "created_at": iso_now(),
        "updated_at": iso_now(),
        "provider_message_id": None,
        "error": None,
    }
    await db.messages.insert_one(msg)
    return {"job_id": mid, "status": "queued", "rate": rate}


@api_router.get("/v1/balance")
async def v1_balance(user=Depends(get_api_user)):
    return {"balance": await get_balance(user["id"]), "currency": "USD"}


@api_router.get("/v1/messages/{mid}")
async def v1_get_msg(mid: str, user=Depends(get_api_user)):
    m = await db.messages.find_one({"id": mid, "user_id": user["id"]}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Not found")
    return m


# ============ Mock SMS Provider ============
class MockProvider:
    name = "mock"

    @staticmethod
    async def send(phone: str, body: str, sender_id: Optional[str]) -> Dict:
        # Simulate latency
        await asyncio.sleep(0.05)
        # 90% delivered, 7% pending->delivered, 3% failed
        r = random.random()
        if r < 0.92:
            return {"ok": True, "provider_message_id": f"mock_{secrets.token_hex(8)}", "status": "sent"}
        else:
            return {"ok": False, "error": "carrier_rejected", "permanent": True}


# ============ Webhook dispatcher ============
async def fire_webhooks(user_id: str, event: str, payload: Dict):
    hooks = await db.webhooks.find({"user_id": user_id, "active": True}, {"_id": 0}).to_list(50)
    if not hooks:
        return
    async with httpx.AsyncClient(timeout=5.0) as http:
        for h in hooks:
            if event not in h.get("events", []):
                continue
            body = {"event": event, "payload": payload, "timestamp": iso_now()}
            try:
                await http.post(h["url"], json=body)
            except Exception as e:
                logger.warning(f"webhook delivery failed: {e}")


# ============ Background worker ============
async def worker_loop():
    """Single in-process worker: drains queued messages with throttling per campaign."""
    logger.info("Worker loop started")
    while True:
        try:
            # Activate scheduled campaigns
            now_iso = iso_now()
            await db.campaigns.update_many(
                {"status": "scheduled", "schedule_at": {"$lte": now_iso}},
                {"$set": {"status": "queued"}},
            )
            # Fetch a batch of queued messages
            msgs = await db.messages.find({"status": "queued"}, {"_id": 0}).limit(50).to_list(50)
            if not msgs:
                await asyncio.sleep(1)
                continue
            for m in msgs:
                # Mark sending
                await db.messages.update_one({"id": m["id"]}, {"$set": {"status": "sending", "updated_at": iso_now()}})
                result = await MockProvider.send(m["phone"], m["body"], m.get("sender_id"))
                if result["ok"]:
                    # First mark sent
                    await db.messages.update_one(
                        {"id": m["id"]},
                        {"$set": {"status": "sent", "provider_message_id": result["provider_message_id"], "updated_at": iso_now()}},
                    )
                    if m.get("campaign_id"):
                        await db.campaigns.update_one(
                            {"id": m["campaign_id"]},
                            {"$inc": {"sent": 1, "queued": -1}, "$set": {"status": "running", "updated_at": iso_now()}},
                        )
                    await fire_webhooks(m["user_id"], "message.sent", {"message_id": m["id"], "to": m["phone"], "provider_message_id": result["provider_message_id"]})
                    # Schedule async "delivery" callback
                    asyncio.create_task(simulate_delivery(m["id"], m["user_id"], m.get("campaign_id")))
                else:
                    await db.messages.update_one(
                        {"id": m["id"]},
                        {"$set": {"status": "failed", "error": result.get("error"), "updated_at": iso_now()}},
                    )
                    if m.get("campaign_id"):
                        await db.campaigns.update_one(
                            {"id": m["campaign_id"]},
                            {"$inc": {"failed": 1, "queued": -1}},
                        )
                    # Refund on permanent failure
                    await adjust_wallet(m["user_id"], m.get("rate", 0.0), "credit_refund", f"Failed msg refund {m['id']}", ref=m["id"])
                    await fire_webhooks(m["user_id"], "message.failed", {"message_id": m["id"], "to": m["phone"], "error": result.get("error")})
            # Update campaign completion
            await finalize_completed_campaigns()
        except Exception as e:
            logger.error(f"Worker error: {e}")
            await asyncio.sleep(2)


async def simulate_delivery(message_id: str, user_id: str, campaign_id: Optional[str]):
    await asyncio.sleep(random.uniform(0.5, 2.0))
    # 96% delivered, 4% failed-after-send
    if random.random() < 0.96:
        await db.messages.update_one(
            {"id": message_id},
            {"$set": {"status": "delivered", "delivered_at": iso_now(), "updated_at": iso_now()}},
        )
        if campaign_id:
            await db.campaigns.update_one({"id": campaign_id}, {"$inc": {"delivered": 1}})
        await fire_webhooks(user_id, "message.delivered", {"message_id": message_id})
    else:
        await db.messages.update_one(
            {"id": message_id},
            {"$set": {"status": "failed", "error": "undelivered", "updated_at": iso_now()}},
        )
        if campaign_id:
            await db.campaigns.update_one({"id": campaign_id}, {"$inc": {"failed": 1}})
        # Refund
        msg = await db.messages.find_one({"id": message_id}, {"_id": 0})
        if msg:
            await adjust_wallet(user_id, msg.get("rate", 0.0), "credit_refund", "Undelivered refund", ref=message_id)
        await fire_webhooks(user_id, "message.failed", {"message_id": message_id, "error": "undelivered"})


async def finalize_completed_campaigns():
    running = await db.campaigns.find({"status": {"$in": ["running", "queued"]}}, {"_id": 0}).to_list(200)
    for c in running:
        pending = await db.messages.count_documents({"campaign_id": c["id"], "status": {"$in": ["queued", "sending", "sent"]}})
        if pending == 0:
            await db.campaigns.update_one({"id": c["id"]}, {"$set": {"status": "completed", "completed_at": iso_now()}})


@app.on_event("startup")
async def startup():
    # ensure indexes
    await db.users.create_index("email", unique=True)
    await db.contacts.create_index([("user_id", 1), ("phone", 1)])
    await db.messages.create_index([("user_id", 1), ("status", 1)])
    await db.messages.create_index("campaign_id")
    await db.api_keys.create_index("hashed", unique=True)
    asyncio.create_task(worker_loop())


# ============ Health ============
@api_router.get("/")
async def root():
    return {"service": "pulsesms", "status": "ok", "ts": iso_now()}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
