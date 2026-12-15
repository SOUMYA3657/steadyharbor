FROM python:3.13-slim
WORKDIR /opt/retreat
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HARBOR_AI=off PORT=8920
COPY requirements.txt ./
RUN python -m pip install --only-binary=:all: --no-cache-dir -r requirements.txt && python -m pip check
COPY server/ server/
COPY web/ web/
USER 10123:10123
EXPOSE 8920
CMD ["sh","-c","exec python -m uvicorn server.main:api --host 0.0.0.0 --port $PORT --no-access-log --no-proxy-headers"]
