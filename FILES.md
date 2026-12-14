# Ticket Automation Tool File Directory

Below is the list of all files created for the database and Python API setup.

## Database Management & Schema

* [start_db.sh](file:///home/Linux_Username/Desktop/Tickitty_dev/start_db.sh)
  * **Description**: Starts the PostgreSQL database cluster on port `5433` (preventing conflicts with system PostgreSQL on port `5432`) with the socket directory configured locally.
* [stop_db.sh](file:///home/Linux_Username/Desktop/Tickitty_dev/stop_db.sh)
  * **Description**: Stops the PostgreSQL database cluster server.
* [connect_db.sh](file:///home/Linux_Username/Desktop/Tickitty_dev/connect_db.sh)
  * **Description**: Interactive terminal shortcut to connect to the `TATv1` database using the `psql` command.
* [schema.sql](file:///home/Linux_Username/Desktop/Tickitty_dev/schema.sql)
  * **Description**: Contains SQL instructions to set up the `tickets` table and insert initial/sample ticket templates.

## Python API Service (`/api`)

* [api/requirements.txt](file:///home/Linux_Username/Desktop/Tickitty_dev/api/requirements.txt)
  * **Description**: Lists Python package dependencies required for the API (`fastapi`, `uvicorn`, `psycopg`, `pydantic`).
* [api/database.py](file:///home/Linux_Username/Desktop/Tickitty_dev/api/database.py)
  * **Description**: Provides database connection logic using `psycopg` to connect to `TATv1` on port `5433` with a dictionary-based row factory.
* [api/schemas.py](file:///home/Linux_Username/Desktop/Tickitty_dev/api/schemas.py)
  * **Description**: Declares Pydantic models for data validation, structure enforcement, and response serialization.
* [api/main.py](file:///home/Linux_Username/Desktop/Tickitty_dev/api/main.py)
  * **Description**: The core FastAPI application. Configures CORS (allowing connections from Google Chrome extensions) and exposes endpoints to fetch, search, and insert ticket templates.
* [api/run_api.sh](file:///home/Linux_Username/Desktop/Tickitty_dev/api/run_api.sh)
  * **Description**: Automation script to handle Python environment creation, dependency installations (working around Ubuntu PEP 668 limitations), and starting the API server on port `8000`.
* [api/stop_api.sh](file:///home/Linux_Username/Desktop/Tickitty_dev/api/stop_api.sh)
  * **Description**: Helper script to find and safely stop the running FastAPI server.

## Google Chrome Extension (`/extension`)

* [extension/manifest.json](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/manifest.json)
  * **Description**: Declares extension settings, Manifest V3 metadata, permissions (`activeTab`, `scripting`, `tabs`), and maps the action popup page.
* [extension/popup.html](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/popup.html)
  * **Description**: Defines layout structure for the popup panel (ticket type select, dynamic fields, and Submit button).
* [extension/popup.css](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/popup.css)
  * **Description**: Implements visual styles (glassmorphism card dark theme, underline-only dynamic inputs, and active yellow `#ffde59` submit button).
* [extension/popup.js](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/popup.js)
  * **Description**: Handles ticket loading from the API, dynamic field generation for target tickets (e.g. adding a required "Name" field for "Unlock Doc"), validation, and sending form-fill messages to HubSpot.
* [extension/content.js](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/content.js)
  * **Description**: Injected script that listens for messages from the popup, prepends dynamic inputs (like caller name) to description, and auto-fills fields inside the HubSpot tab using simulated React DOM events.


