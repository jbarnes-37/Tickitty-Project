from fastapi import FastAPI, HTTPException, Query, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
from api.database import get_db_connection
from api.schemas import TicketCreate, TicketResponse
from mangum import Mangum
import psycopg

API_KEY = "my-secret-token"  # Secret token for authentication

def verify_api_key(x_api_key: Optional[str] = Header(None, alias="X-API-Key")):
    if x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid API Key")

def verify_user_email(x_user_email: Optional[str] = Header(None, alias="X-User-Email")):
    if not x_user_email:
        raise HTTPException(status_code=400, detail="Missing required header: X-User-Email")
    
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id, is_active FROM users WHERE email = %s;", (x_user_email.strip().lower(),))
                row = cur.fetchone()
                if not row:
                    raise HTTPException(status_code=403, detail=f"Email '{x_user_email}' is not whitelisted.")
                if not row['is_active']:
                    raise HTTPException(status_code=403, detail="Your whitelisted account is deactivated.")
                return row['id']
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database verification error: {str(e)}")

app = FastAPI(title="Ticket Automation Tool API", dependencies=[Depends(verify_api_key)])
handler = Mangum(app)


# Enable CORS for Chrome Extension integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permits requests from chrome extensions or any local frontend
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "running", "service": "Ticket Automation Tool API"}

@app.get("/tickets", response_model=List[TicketResponse])
def get_tickets(user_id: int = Depends(verify_user_email)):
    """
    Retrieve all ticket templates belonging to the whitelisted user.
    """
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM tickets WHERE user_id = %s ORDER BY id ASC;", (user_id,))
                rows = cur.fetchall()
                return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@app.get("/tickets/search", response_model=List[TicketResponse])
def search_tickets(
    name: Optional[str] = Query(None, description="Search by exact or partial ticket name"),
    category: Optional[str] = Query(None, description="Search by exact or partial ticket category"),
    user_id: int = Depends(verify_user_email)
):
    """
    Search ticket templates belonging to the user by name or category.
    """
    if not name and not category:
        raise HTTPException(status_code=400, detail="Must provide either 'name' or 'category' query parameter.")
    
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                query = "SELECT * FROM tickets WHERE user_id = %s AND "
                conditions = []
                params = [user_id]
                
                if name:
                    conditions.append("ticket_name ILIKE %s")
                    params.append(f"%{name}%")
                if category:
                      conditions.append("ticket_category ILIKE %s")
                      params.append(f"%{category}%")
                
                query += " AND ".join(conditions)
                query += " ORDER BY id ASC;"
                
                cur.execute(query, params)
                rows = cur.fetchall()
                return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@app.post("/tickets", response_model=TicketResponse, status_code=201)
def create_ticket(ticket: TicketCreate, user_id: int = Depends(verify_user_email)):
    """
    Create a new ticket template for the user.
    """
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO tickets (user_id, ticket_name, ticket_pipeline, ticket_description, ticket_category, dso_practice_ticket)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING *;
                    """,
                    (
                        user_id,
                        ticket.ticket_name,
                        ticket.ticket_pipeline,
                        ticket.ticket_description,
                        ticket.ticket_category,
                        ticket.dso_practice_ticket
                    )
                )
                row = cur.fetchone()
                conn.commit()
                return row
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

