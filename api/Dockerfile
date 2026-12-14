FROM public.ecr.aws/lambda/python:3.11

# Copy requirements
COPY requirements.txt ${LAMBDA_TASK_ROOT}/

# Install requirements
RUN pip install --no-cache-dir -r requirements.txt

# Copy application module files maintaining the "api" package structure
COPY database.py main.py schemas.py ${LAMBDA_TASK_ROOT}/api/

# Create an empty __init__.py to make it a package
RUN touch ${LAMBDA_TASK_ROOT}/api/__init__.py

# Set the Lambda handler entry point
CMD [ "api.main.handler" ]
