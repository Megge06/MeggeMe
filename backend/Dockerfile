FROM golang:1.27-alpine AS builder

WORKDIR /app

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./

RUN go build -o indieweb-backend .

FROM alpine:3.23

COPY --from=builder /app/indieweb-backend /indieweb-backend

CMD ["/indieweb-backend"]
