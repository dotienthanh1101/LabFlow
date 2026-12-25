import os
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import psycopg
from psycopg.rows import dict_row
from argon2 import PasswordHasher

ROOT = Path(__file__).resolve().parents[1]
ph = PasswordHasher()
TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def now():
    return datetime.now(TZ)


def connect():
    return psycopg.connect(
        os.environ["DATABASE_URL"],
        row_factory=dict_row,
        options="-c timezone=Asia/Ho_Chi_Minh",
    )


def initialize():
    with connect() as c:
        c.execute((ROOT / "backend/schema.sql").read_text(encoding="utf8"))
        if c.execute("select id from users limit 1").fetchone():
            return
        demo = os.getenv("LAB_DEMO") == "1"
        password = "LabDemo@2026" if demo else os.environ["ADMIN_PASSWORD"]
        if len(password) < 10:
            raise ValueError("ADMIN_PASSWORD must have at least 10 characters")
        for role, name in zip(
            ["admin", "staff", "teacher", "student"],
            ["Nguyễn Minh Anh", "Trần Hoàng Nam", "Lê Thanh Hà", "Phạm Gia Huy"],
        ):
            c.execute(
                "insert into users(name,email,pwd,role) values(%s,%s,%s,%s)",
                (name, role + "@lab.edu.vn", ph.hash(password), role),
            )
            if not demo:
                return
        for name, capacity in [
            ("A101 · Điện tử", 24),
            ("A102 · Vật lý", 32),
            ("B201 · Hóa học", 20),
            ("B202 · Sinh học", 36),
            ("C301 · Robot", 16),
            ("C302 · Máy tính", 48),
        ]:
            c.execute(
                "insert into rooms(name,capacity,active) values(%s,%s,true)",
                (name, capacity),
            )
        for i, name in enumerate(
            [
                "Máy hiện sóng",
                "Đồng hồ vạn năng",
                "Bộ quang học",
                "Cảm biến lực",
                "Máy đo pH",
                "Cân phân tích",
                "Kính hiển vi",
                "Máy ly tâm",
                "Kit Arduino",
                "Cánh tay robot",
                "Laptop Dell",
                "Máy chiếu",
            ],
            1,
        ):
            c.execute(
                "insert into devices(code,name,room,active) values(%s,%s,%s,true)",
                (f"TB-{i:03}", name, (i + 1) // 2),
            )
        t = now().replace(minute=0, second=0, microsecond=0)
        for i in range(24):
            start = t + timedelta(hours=[1, 2, 3, 4, 5, 6][i % 6], days=-(i // 6))
            c.execute(
                """insert into bookings(uid,room,purpose,size,start_at,end_at,status)
                      values(%s,%s,%s,12,%s,%s,%s)""",
                (
                    3 + i % 2,
                    1 + i % 6,
                    [
                        "Đo tín hiệu",
                        "Thực hành cơ học",
                        "Phân tích mẫu",
                        "Quan sát tế bào",
                        "Lập trình robot",
                        "Mạng máy tính",
                    ][i % 6],
                    start,
                    start + timedelta(hours=1),
                    "pending" if i in (1, 3) else "approved",
                ),
            )
        for i in range(1, 9):
            c.execute(
                """insert into loans(uid,device,due,issued,returned,status)
              values(4,%s,%s,%s,%s,%s)""",
                (
                    i,
                    t + timedelta(days=i - 2),
                    t - timedelta(days=i + 2),
                    t - timedelta(days=1) if i > 3 else None,
                    "returned" if i > 3 else "issued",
                ),
            )
        c.execute(
            "insert into incidents(uid,device,kind,details) values(4,10,'damage','Khớp xoay bị kẹt')"
        )
