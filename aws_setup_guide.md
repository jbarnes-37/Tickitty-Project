# AWS Serverless Deployment Guide for Tickitty by JBIT

This guide provides step-by-step instructions to configure your AWS environment, provision an RDS PostgreSQL database, import your local database state, build your container, and deploy it to AWS Lambda.

---

## 🛠️ Step 1: Install AWS CLI & Configure Credentials

### 1. Install AWS CLI
* **Windows (PowerShell)**:
  ```powershell
  winget install Amazon.AWSCLI
  ```
  *(Restart your PowerShell window after it finishes installing).*
* **Linux (Ubuntu)**:
  ```bash
  sudo apt-get update
  sudo apt-get install -y awscli
  ```

### 2. Create an IAM User on AWS
1. Log into your **[AWS Console](https://console.aws.amazon.com/)**.
2. Search for **IAM** in the top search bar.
3. Click **Users** -> **Create user**.
4. Set name (e.g., `tickitty-deployer`). Click **Next**.
5. Select **Attach policies directly** and check:
   * `AmazonRDSFullAccess`
   * `AWSLambda_FullAccess`
   * `AmazonEC2ContainerRegistryFullAccess`
   * `IAMFullAccess` (needed to create execution roles for Lambda)
6. Click **Next** -> **Create user**.

### 3. Generate Access Keys
1. In the IAM Users list, click on your newly created user (`tickitty-deployer`).
2. Go to the **Security credentials** tab.
3. Scroll to **Access keys** and click **Create access key**.
4. Choose **Command Line Interface (CLI)**, check the confirmation box, and click **Next** -> **Create access key**.
5. **Copy the Access Key ID and Secret Access Key** (save them in a password manager; you won't see them again).

### 4. Configure CLI locally
In your local command prompt or terminal, run:
```bash
aws configure
```
Enter your keys and preferred region (e.g., `us-east-1`):
* **AWS Access Key ID**: `YOUR_ACCESS_KEY`
* **AWS Secret Access Key**: `YOUR_SECRET_KEY`
* **Default region name**: `us-east-1`
* **Default output format**: `json`

---

## 🗄️ Step 2: Set Up AWS RDS PostgreSQL Database

1. In the AWS Console, search for **RDS**.
2. Click **Create database**.
3. Choose **Standard create** -> **PostgreSQL**.
4. **Templates**: Select **Free tier** (this ensures you don't get charged under db.t4g.micro/db.t3.micro).
5. **Settings**:
   * **DB instance identifier**: `tickitty-db`
   * **Master username**: `YOUR_UN` (matches your local script username)
   * **Master password**: *Choose a secure password and save it!*
6. **Connectivity**:
   * **Public access**: Select **Yes** (required so you can import your schema and connect the Lambda/work PC outside of a VPC).
   * **VPC security group**: Choose **Create new** (name it `tickitty-db-sg`).
7. Click **Create database** (it will take ~5–10 minutes to provision).

### 🔓 Open Database Access (Port 5432)
1. Once the database status changes to **Available**, click on `tickitty-db`.
2. Under **Connectivity & security**, click the link under **VPC security groups**.
3. Click the **Inbound rules** tab -> **Edit inbound rules**.
4. Add a rule:
   * **Type**: `PostgreSQL` (Port 5432)
   * **Source**: `Anywhere-IPv4` (`0.0.0.0/0`) or `My IP` (for strict security).
   * Click **Save rules**.

---

## ⚡ Step 3: Migrate Database Schema & Data

Copy your database **Endpoint** from your RDS database dashboard (looks like `tickitty-db.xxxxxx.us-east-1.rds.amazonaws.com`).

Run this command in your local terminal on your home PC to import all your tickets and table structures:

```bash
# Enter your RDS master password when prompted
psql -h YOUR_RDS_ENDPOINT -U Linux_Username -d postgres -f schema.sql
```

*(Note: We use `-d postgres` as the default database).*

---

## 📦 Step 4: Build & Push Container to AWS ECR

1. Open your terminal in the `api/` directory:
   ```bash
   cd api
   ```
2. **Create an Elastic Container Registry (ECR) repository** in AWS:
   ```bash
   aws ecr create-repository --repository-name tickitty-api --region us-east-1
   ```
   *(Copy the `repositoryUri` from the output, which looks like `123456789012.dkr.ecr.us-east-1.amazonaws.com/tickitty-api`)*.
3. **Log in Docker to ECR**:
   ```bash
   aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com
   ```
4. **Build your Docker image**:
   ```bash
   docker build -t tickitty-api .
   ```
5. **Tag your image**:
   ```bash
   docker tag tickitty-api:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/tickitty-api:latest
   ```
6. **Push to ECR**:
   ```bash
   docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/tickitty-api:latest
   ```

---

## 🚀 Step 5: Deploy AWS Lambda Function

1. Search for **Lambda** in the AWS Console.
2. Click **Create function**.
3. Choose **Container image**.
4. **Function name**: `tickitty-backend`
5. **Container image URI**: Click **Browse ECR** and select your `tickitty-api:latest` image.
6. Under **Change default execution role**, ensure *Create a new role with basic Lambda permissions* is selected.
7. Click **Create function**.

### ⚙️ Configure Environment Variables & URLs
1. In your new Lambda function page, go to **Configuration** -> **Environment variables** -> **Edit**.
2. Add the following variables (matching your RDS details):
   * `DB_HOST`: *Your RDS Endpoint URL*
   * `DB_PORT`: `5432`
   * `DB_NAME`: `postgres`
   * `DB_USER`: `Linux_Username`
   * `DB_PASSWORD`: *Your RDS Password*
3. Click **Save**.

### 🌐 Enable Public Function URL (HTTPS Endpoint)
1. Go to **Configuration** -> **Function URL** -> **Create Function URL**.
2. **Auth type**: Select **NONE** (since we protect our API using our custom `X-API-Key` header logic in the code).
3. Check the **Configure cross-origin resource sharing (CORS)** box to allow connections from your extension.
4. Click **Save**.
5. **Copy the Function URL** (looks like `https://xxxx.lambda-url.us-east-1.on.aws/`).

---

## 🔌 Step 6: Connect Chrome Extension
Update the `API_BASE_URL` in [extension/popup.js](file:///home/Linux_Username/Desktop/Tickitty_dev/extension/popup.js#L2) to use your new Lambda Function URL:

```javascript
const API_BASE_URL = "https://xxxx.lambda-url.us-east-1.on.aws";
```

Reload the extension in `chrome://extensions/`. You can now run your ticket automations from work, home, or anywhere in the world!
