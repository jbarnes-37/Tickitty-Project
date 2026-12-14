# Tickitty by JBIT

Tickitty by JBIT was a ticket automation tool designed to streamline ticket management and creation within HubSpot. It featured a Google (Dev Mode) Chrome Extension frontend, a FastAPI backend service, and a local PostgreSQL database cluster until it was migrated to AWS DynamoDB.

## Architecture

1. **Frontend**: Google Chrome Extension with dynamic form generation based on selected ticket type. Interacts directly with the HubSpot React DOM inside iframes using simulated React events.
2. **Backend**: FastAPI Python API running locally, which acts as a bridge between the extension and the database, secured via token authorization.
3. **Database**: Local PostgreSQL database cluster containing ticket templates > AWS DynamoDB.

## File Structure

For details on the project's file structure and the roles of individual files, please see [FILES.md](FILES.md).

## Getting Started

### 1. Database Setup
Ensure PostgreSQL is started using the helper script:
```bash
./start_db.sh
```

### 2. Run API
Start the FastAPI backend:
```bash
cd api
./run_api.sh
```

### 3. Load Chrome Extension
1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top-right).
3. Click **Load unpacked** and select the `/extension` directory from this project repository.
4. This created an icon like any other chrome extension that, when clicked, opened the pop-up I could use to select a ticket, fill in the required fields, and submit it in accordance with guidelines and principles.

### FAQ
1. Why google chrome extension? To avoid additional security exposure at work. Assuming any input was an attack vector (the codebase, the api's, the SSH Tunnel to the pSQL, or the program itself), I didn't want to cause a potential unknown attack vector. So I developed on my personal equipment, migrated to AWS, and pulled files for chrome from there. At that point any threat actor would have to get through AWS security, google security, or HubSpot security, before any potential vulnerability could be realized against the company.
2. Why PostGres? The application was designed to be scalable. From the beginning I knew it would be best to host on AWS, which meant as a by product, any of my co-workers could benefit and utilize the service as well. pSQL seemed like the best future proof method to enable "users". It was also the SQL I thought would have best career implication if I learned it.
3. Challenges Overcame:
   1 - Learning dependencies. Before this project I was lightly familiar with mySQL and had no technical knowledge of AWS.
   2 - HubSpot UI / iFrames - Hubspot's backend relies on a framework (like react or angular), which added complexity to implementation. It went from "a little html / dom manipulation" to "html/JS identification, event simulation, and automation". 
