from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any
import sqlite3, json, uuid
from pathlib import Path

DB = Path(__file__).with_name("tracker.db")
app = FastAPI(title="UPSC Command Centre API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

COLLECTIONS = {"topics", "logs", "tasks", "revisions", "tests", "settings"}

def conn():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c

def init():
    with conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS records (
            collection TEXT NOT NULL,
            id TEXT NOT NULL,
            payload TEXT NOT NULL,
            PRIMARY KEY(collection, id)
        )""")
        row = c.execute("SELECT COUNT(*) n FROM records WHERE collection='topics'").fetchone()
        if row["n"] == 0:
            seeds = [
                ("Polity", ["Constitutional framework","Preamble","Fundamental Rights","DPSP and Fundamental Duties","Parliament","President and Governor","Judiciary","Federalism","Local Government","Constitutional and statutory bodies"]),
                ("Modern History", ["Advent of Europeans","British expansion","Revolt of 1857","Socio-religious reform movements","National movement 1885–1919","Gandhian era","Constitutional developments","Post-independence consolidation"]),
                ("Ancient & Medieval History", ["Indus Valley Civilization","Vedic Age","Mahajanapadas and Buddhism/Jainism","Mauryan Empire","Gupta Age","Delhi Sultanate","Mughal Empire","Bhakti and Sufi movements"]),
                ("Geography", ["Physical geography","Indian physiography","Climate and monsoon","Rivers and water resources","Soils and agriculture","Resources and industries","World mapping","Disasters"]),
                ("Indian Economy", ["National income","Inflation","Money and banking","Fiscal policy and budget","External sector","Employment and poverty","Inclusive growth","Agriculture","Infrastructure"]),
                ("Environment", ["Ecology basics","Biodiversity","Protected areas","Climate change","Pollution","Environmental conventions","Environmental impact assessment"]),
                ("Science & Technology", ["Space technology","Biotechnology","Artificial intelligence","Nanotechnology","Defence technology","Health and diseases"]),
                ("Art & Culture", ["Architecture","Sculpture and paintings","Classical dances and music","Literature","UNESCO heritage"]),
                ("International Relations", ["India and neighbourhood","Bilateral relations","International institutions","Regional groupings"]),
                ("Governance & Social Justice", ["Transparency and accountability","E-governance","Welfare schemes","Health","Education","Vulnerable sections"]),
                ("Ethics (GS IV)", ["Ethical theories","Attitude","Aptitude and values","Emotional intelligence","Thinkers","Probity in governance","Case studies"]),
                ("CSAT", ["Comprehension","Logical reasoning","Analytical ability","Basic numeracy","Data interpretation"]),
                ("Essay", ["Essay practice 1","Essay practice 2","Essay practice 3"]),
                ("Optional Subject", ["Add your optional topics here"]),
                ("Current Affairs", ["Daily newspaper","Monthly compilation","Government schemes","Reports and indices","Important judgments"]),
                ("APPSC: Andhra Pradesh", ["AP history and culture","AP geography","AP economy","AP polity and administration","AP schemes and welfare","AP current affairs","AP bifurcation and Reorganisation Act"])
            ]
            for subject, topics in seeds:
                for topic in topics:
                    exam = "APPSC" if subject.startswith("APPSC:") else ("BOTH" if subject not in ["Optional Subject"] else "UPSC")
                    payload = {"subject": subject, "name": topic, "status": "Not Started", "exam": exam, "priority": "Medium", "notes": ""}
                    c.execute("INSERT INTO records VALUES(?,?,?)", ("topics", str(uuid.uuid4()), json.dumps(payload)))
        defaults = [
            ("dailyHoursTarget", 6),
            ("upscPrelimsDate", ""),
            ("upscMainsDate", ""),
            ("appscExamDate", ""),
            ("userName", "My Preparation")
        ]
        for key, value in defaults:
            exists = c.execute("SELECT 1 FROM records WHERE collection='settings' AND id=?", (key,)).fetchone()
            if not exists:
                c.execute("INSERT INTO records VALUES(?,?,?)", ("settings", key, json.dumps({"value": value})))

init()

class Record(BaseModel):
    data: dict[str, Any]

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/{collection}")
def list_records(collection: str):
    if collection not in COLLECTIONS: raise HTTPException(404, "Unknown collection")
    with conn() as c:
        rows = c.execute("SELECT id,payload FROM records WHERE collection=? ORDER BY rowid DESC", (collection,)).fetchall()
    return [{"id": r["id"], **json.loads(r["payload"])} for r in rows]

@app.post("/api/{collection}")
def create_record(collection: str, record: Record):
    if collection not in COLLECTIONS: raise HTTPException(404, "Unknown collection")
    rid = str(uuid.uuid4())
    with conn() as c:
        c.execute("INSERT INTO records VALUES(?,?,?)", (collection, rid, json.dumps(record.data)))
    return {"id": rid, **record.data}

@app.put("/api/{collection}/{rid}")
def update_record(collection: str, rid: str, record: Record):
    if collection not in COLLECTIONS: raise HTTPException(404, "Unknown collection")
    with conn() as c:
        cur = c.execute("UPDATE records SET payload=? WHERE collection=? AND id=?", (json.dumps(record.data), collection, rid))
        if cur.rowcount == 0: raise HTTPException(404, "Record not found")
    return {"id": rid, **record.data}

@app.delete("/api/{collection}/{rid}")
def delete_record(collection: str, rid: str):
    if collection not in COLLECTIONS: raise HTTPException(404, "Unknown collection")
    with conn() as c:
        c.execute("DELETE FROM records WHERE collection=? AND id=?", (collection, rid))
    return {"deleted": True}
