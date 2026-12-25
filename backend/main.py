import os
import secrets
from contextlib import asynccontextmanager
from datetime import timedelta, datetime
from typing import Literal, Annotated

from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, HTTPException, Depends, Response, Cookie
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, EmailStr, Field, AwareDatetime
from psycopg import IntegrityError

from .db import ROOT, connect, initialize, now, ph


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(title="LabFlow", lifespan=lifespan)


def check(ok, message="Không có quyền thực hiện", code=403):
    if not ok:
        raise HTTPException(code, message)


def db():
    try:
        with connect() as c:
            yield c
    except IntegrityError:
        raise HTTPException(409, "Dữ liệu đã trùng hoặc tài nguyên vừa được đăng ký")


def one(c, sql, *args):
    row = c.execute(sql, args).fetchone()
    check(row, "Không tìm thấy dữ liệu", 404)
    return row


def current(c=Depends(db), lab: str = Cookie("")):
    u = c.execute(
        """select u.id,name,email,role from users u join sessions s on s.uid=u.id
                  where s.token=%s and expires>now() and active""",
        (lab,),
    ).fetchone()
    check(u, "Vui lòng đăng nhập", 401)
    return u


def manager(u):
    return u["role"] in ("admin", "staff")


def notify(c, uid, body):
    c.execute("insert into notices(uid,body) values(%s,%s)", (uid, body))


def alert_staff(c, body):
    c.execute(
        """insert into notices(uid,body) select id,%s from users
              where active and role in ('admin','staff')""",
        (body,),
    )


Text = Annotated[str, Field(min_length=1, max_length=150)]
Count = Annotated[int, Field(gt=0, le=10000)]


class Model(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Login(Model):
    email: EmailStr
    password: Text


@app.post("/api/login")
def login(x: Login, response: Response, c=Depends(db)):
    user = c.execute(
        "select * from users where email=%s and active", (x.email.lower(),)
    ).fetchone()
    try:
        valid = user and ph.verify(user["pwd"], x.password)
    except VerifyMismatchError:
        valid = False
    check(valid, "Sai tài khoản, mật khẩu hoặc tài khoản bị khóa", 401)
    token = secrets.token_urlsafe(32)
    c.execute("delete from sessions where expires<=now()")
    c.execute(
        "insert into sessions values(%s,%s,now()+interval '12 hours')",
        (token, user["id"]),
    )
    response.set_cookie(
        "lab",
        token,
        httponly=True,
        samesite="strict",
        max_age=43200,
        secure=os.getenv("HTTPS") == "1",
    )
    return {"role": user["role"]}


@app.post("/api/logout")
def logout(response: Response, lab: str = Cookie(""), c=Depends(db)):
    c.execute("delete from sessions where token=%s", (lab,))
    response.delete_cookie("lab")


@app.get("/api/state")
def state(u=Depends(current), c=Depends(db)):
    uid, all_rows = u["id"], manager(u)

    def rows(sql, *args):
        return c.execute(sql, args).fetchall()

    users = []
    if u["role"] == "admin":
        users = rows("select id,name,email,role,active from users order by id")
    elif u["role"] == "teacher":
        users = rows(
            "select id,name,email from users where active and role='student' order by name"
        )
    teams = rows(
        """select t.*,array(select uid from members where team=t.id) as students
                 from teams t where owner=%s order by id""",
        uid,
    )
    bookings = rows(
        """select b.id,b.room,b.size,b.start_at,b.end_at,b.status,b.uid=%s as mine,
        case when %s or b.uid=%s or m.uid is not null then b.purpose else 'Đã giữ chỗ' end as purpose,
        case when %s or b.uid=%s then u.name end as person,t.name as team_name,m.uid is not null as member
        from bookings b join users u on u.id=b.uid left join teams t on t.id=b.team
        left join members m on m.team=t.id and m.uid=%s
        where %s or b.uid=%s or b.status in ('pending','approved') order by start_at""",
        uid,
        all_rows,
        uid,
        all_rows,
        uid,
        uid,
        all_rows,
        uid,
    )
    devices = rows(
        """select d.*,i.status as issue,l.status as loan from devices d
        left join incidents i on i.device=d.id and i.status!='resolved'
        left join loans l on l.device=d.id and l.status in ('pending','approved','issued') order by d.id"""
    )
    loans = rows(
        """select l.*,u.name person from loans l join users u on u.id=l.uid
                  where %s or uid=%s order by l.id desc""",
        all_rows,
        uid,
    )
    incidents = rows(
        """select i.*,u.name person from incidents i join users u on i.uid=u.id
                     where %s or uid=%s order by i.id desc""",
        all_rows,
        uid,
    )
    notices = rows("select * from notices where uid=%s order by id desc limit 100", uid)
    return dict(
        me=u,
        users=users,
        teams=teams,
        rooms=rows("select * from rooms order by id"),
        bookings=bookings,
        devices=devices,
        loans=loans,
        incidents=incidents,
        notices=notices,
        settings=one(c, "select * from settings"),
        clock=now(),
    )


@app.post("/api/read")
def read(u=Depends(current), c=Depends(db)):
    c.execute("update notices set seen=true where uid=%s", (u["id"],))


class Profile(Model):
    name: Text
    email: EmailStr
    password: Annotated[str, Field(min_length=8, max_length=150)] | None = None


class Account(Profile):
    role: Literal["admin", "student", "teacher", "staff"]
    active: bool = True
    id: int | None = None


@app.post("/api/profile")
def profile(x: Profile, u=Depends(current), c=Depends(db)):
    c.execute(
        "update users set name=%s,email=%s,pwd=coalesce(%s,pwd) where id=%s",
        (x.name, x.email.lower(), ph.hash(x.password) if x.password else None, u["id"]),
    )
    if x.password:
        c.execute("delete from sessions where uid=%s", (u["id"],))


@app.post("/api/users")
def account(x: Account, u=Depends(current), c=Depends(db)):
    check(u["role"] == "admin" and x.id != u["id"])
    args = (
        x.name,
        x.email.lower(),
        x.role,
        x.active,
        ph.hash(x.password) if x.password else None,
    )
    if x.id is None:
        check(x.password, "Cần mật khẩu", 422)
        c.execute(
            "insert into users(name,email,role,active,pwd) values(%s,%s,%s,%s,%s)", args
        )
    else:
        one(
            c,
            """update users set name=%s,email=%s,role=%s,active=%s,pwd=coalesce(%s,pwd)
              where id=%s returning id""",
            *args,
            x.id,
        )
        c.execute("delete from sessions where uid=%s", (x.id,))


class Settings(Model):
    hours: Annotated[int, Field(ge=1, le=24)]
    days: Annotated[int, Field(ge=1, le=365)]


@app.post("/api/settings")
def settings(x: Settings, u=Depends(current), c=Depends(db)):
    check(u["role"] == "admin")
    c.execute("update settings set hours=%s,days=%s", (x.hours, x.days))


class Named(Model):
    id: int | None = None
    name: Text


class Team(Named):
    students: set[int]


@app.post("/api/teams")
def team(x: Team, u=Depends(current), c=Depends(db)):
    check(u["role"] == "teacher")
    check(
        one(
            c,
            "select count(*) n from users where active and role='student' and id=any(%s)",
            list(x.students),
        )["n"]
        == len(x.students),
        "Thành viên không hợp lệ",
        422,
    )
    if x.id is None:
        tid = one(
            c,
            "insert into teams(owner,name) values(%s,%s) returning id",
            u["id"],
            x.name,
        )["id"]
    else:
        tid = one(
            c,
            "update teams set name=%s where id=%s and owner=%s returning id",
            x.name,
            x.id,
            u["id"],
        )["id"]
        check(
            not c.execute(
                """select id from bookings where team=%s and end_at>now()
             and status in ('pending','approved') and size<%s""",
                (tid, len(x.students)),
            ).fetchone(),
            "Nhóm vượt số chỗ đã đặt",
            409,
        )
        c.execute("delete from members where team=%s", (tid,))
    for sid in x.students:
        c.execute("insert into members values(%s,%s)", (tid, sid))


class Room(Named):
    capacity: Count
    active: bool = True


@app.post("/api/rooms")
def room(x: Room, u=Depends(current), c=Depends(db)):
    check(manager(u))
    args = (x.name, x.capacity, x.active)
    if x.id is None:
        c.execute("insert into rooms(name,capacity,active) values(%s,%s,%s)", args)
    else:
        one(c, "select id from rooms where id=%s for update", x.id)
        check(
            not c.execute(
                """select id from bookings where room=%s and end_at>now()
          and status in ('pending','approved') and (size>%s or not %s)""",
                (x.id, x.capacity, x.active),
            ).fetchone(),
            "Có lịch bị ảnh hưởng, hãy xử lý lịch trước",
            409,
        )
        c.execute(
            "update rooms set name=%s,capacity=%s,active=%s where id=%s", args + (x.id,)
        )


class Device(Named):
    code: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")]
    room: int
    active: bool = True


@app.post("/api/devices")
def device(x: Device, u=Depends(current), c=Depends(db)):
    check(manager(u))
    args = (x.name, x.code.upper(), x.room, x.active)
    if x.id is None:
        c.execute(
            "insert into devices(name,code,room,active) values(%s,%s,%s,%s)", args
        )
    else:
        one(c, "select id from devices where id=%s for update", x.id)
        check(
            not c.execute(
                "select id from loans where device=%s and status in ('pending','approved','issued')",
                (x.id,),
            ).fetchone(),
            "Thiết bị đang có phiếu mượn",
            409,
        )
        c.execute(
            "update devices set name=%s,code=%s,room=%s,active=%s where id=%s",
            args + (x.id,),
        )


class Booking(Model):
    room: int
    size: Count
    purpose: Text
    team: int | None = None
    start_at: AwareDatetime
    end_at: AwareDatetime


@app.post("/api/bookings")
def booking(x: Booking, u=Depends(current), c=Depends(db)):
    hours = one(c, "select hours from settings")["hours"]
    check(
        now() < x.start_at < x.end_at <= x.start_at + timedelta(hours=hours),
        f"Chọn lịch tương lai, tối đa {hours} giờ",
        422,
    )
    r = one(c, "select * from rooms where id=%s for update", x.room)
    check(r["active"] and r["capacity"] >= x.size, "Phòng không phù hợp", 422)
    if x.team is not None:
        check(u["role"] == "teacher")
        one(
            c,
            "select id from teams where owner=%s and id=%s for update",
            u["id"],
            x.team,
        )
        check(
            one(c, "select count(*) n from members where team=%s", x.team)["n"]
            <= x.size,
            "Thiếu chỗ cho nhóm",
            422,
        )
    result = one(
        c,
        """insert into bookings(uid,room,size,purpose,team,start_at,end_at)
               values(%s,%s,%s,%s,%s,%s,%s) returning id""",
        u["id"],
        x.room,
        x.size,
        x.purpose,
        x.team,
        x.start_at,
        x.end_at,
    )
    alert_staff(c, f'Lịch #{result["id"]} · {r["name"]} đang chờ duyệt')
    return result


def available(c, did):
    d = one(c, "select * from devices where id=%s for update", did)
    check(
        d["active"]
        and not c.execute(
            "select id from incidents where device=%s and status!='resolved'", (did,)
        ).fetchone(),
        "Thiết bị tạm ngưng hoặc có sự cố",
        409,
    )
    return d


class Loan(Model):
    device: int
    due: AwareDatetime


@app.post("/api/loans")
def loan(x: Loan, u=Depends(current), c=Depends(db)):
    days = one(c, "select days from settings")["days"]
    check(
        now() < x.due <= now() + timedelta(days=days),
        f"Hạn trả tối đa {days} ngày",
        422,
    )
    d = available(c, x.device)
    result = one(
        c,
        "insert into loans(uid,device,due) values(%s,%s,%s) returning id",
        u["id"],
        x.device,
        x.due,
    )
    alert_staff(c, f'Phiếu #{result["id"]} · {d["name"]} đang chờ duyệt')
    return result


labels = {
    "approved": "Đã duyệt",
    "rejected": "Từ chối",
    "issued": "Đã bàn giao",
    "returned": "Đã trả",
    "cancelled": "Đã hủy",
    "repair": "Đang sửa",
    "lost": "Ghi nhận mất",
    "resolved": "Đã xử lý",
}


class Action(Model):
    status: Literal["approved", "rejected", "cancelled", "issued", "returned"]
    code: str = ""


@app.post("/api/{kind}/{rid}/action")
def action(
    kind: Literal["bookings", "loans"],
    rid: int,
    x: Action,
    u=Depends(current),
    c=Depends(db),
):
    isloan = kind == "loans"
    if isloan:
        did = one(c, "select device from loans where id=%s", rid)["device"]
        d = one(c, "select * from devices where id=%s for update", did)
    row = one(c, f"select * from {kind} where id=%s for update", rid)
    s = x.status
    check(manager(u) or (s == "cancelled" and row["uid"] == u["id"]))
    allowed = {
        "pending": ["approved", "rejected", "cancelled"],
        "approved": ["cancelled"],
    }
    if isloan:
        allowed["approved"].append("issued")
        allowed["issued"] = ["returned"]
    check(s in allowed.get(row["status"], []), "Thao tác không hợp lệ", 409)
    if s in ("approved", "issued"):
        check(
            (row["due"] if isloan else row["start_at"]) > now(), "Đã qua thời hạn", 409
        )
        if isloan:
            available(c, did)
    if s in ("issued", "returned"):
        check(x.code.upper() == d["code"], "Mã QR không khớp", 409)
        c.execute(f"update loans set {s}=now() where id=%s", (rid,))
    if s == "cancelled" and not isloan:
        check(
            row["start_at"] > now() or row["status"] == "pending",
            "Lịch đã bắt đầu",
            409,
        )
    c.execute(f"update {kind} set status=%s where id=%s", (s, rid))
    message = f'{"Phiếu mượn" if isloan else "Lịch phòng"} #{rid} · {labels[s]}'
    notify(c, row["uid"], message)
    if not isloan and row["team"]:
        c.execute(
            "insert into notices(uid,body) select uid,%s from members where team=%s",
            (message, row["team"]),
        )


class Incident(Model):
    device: int
    kind: Literal["loss", "damage"]
    details: Text


@app.post("/api/incidents")
def incident(x: Incident, u=Depends(current), c=Depends(db)):
    d = one(c, "select * from devices where id=%s for update", x.device)
    result = one(
        c,
        "insert into incidents(uid,device,kind,details) values(%s,%s,%s,%s) returning id",
        u["id"],
        x.device,
        x.kind,
        x.details,
    )
    alert_staff(c, f'{d["code"]} · {x.details}')
    return result


class Resolution(Model):
    status: Literal["repair", "lost", "resolved"]
    note: Text


@app.post("/api/incidents/{rid}")
def resolve(rid: int, x: Resolution, u=Depends(current), c=Depends(db)):
    check(manager(u))
    task = one(c, "select * from incidents where id=%s for update", rid)
    check(task["status"] != "resolved", "Sự cố đã đóng", 409)
    if x.status == "lost":
        check(task["kind"] == "loss", "Chỉ xác nhận mất cho báo mất", 422)
        for l in c.execute(
            """update loans set status=case when status='issued' then 'lost' else 'cancelled' end
                    where device=%s and status in ('pending','approved','issued') returning uid,id""",
            (task["device"],),
        ):
            notify(c, l["uid"], f'Đóng phiếu #{l["id"]} do mất thiết bị')
    c.execute(
        "update incidents set status=%s,note=%s where id=%s", (x.status, x.note, rid)
    )
    notify(c, task["uid"], f"Sự cố #{rid} · {labels[x.status]} · {x.note}")


dist = ROOT / "frontend/dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True), name="ui")
