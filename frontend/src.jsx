import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  FlaskConical,
  LayoutDashboard,
  CalendarDays,
  DoorOpen,
  Microscope,
  ArrowLeftRight,
  TriangleAlert,
  Users,
  Settings,
  Bell,
  LogOut,
  Plus,
  Search,
  X,
  ChevronRight,
  Menu,
  QrCode,
  ChartColumn,
  Clock3,
  Check,
  Printer,
  Download,
  ArrowRight,
  UserRound,
  Layers,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import "./style.css";

const roles = {
  admin: "Quản trị viên",
  staff: "Cán bộ phòng",
  teacher: "Giảng viên",
  student: "Sinh viên",
};
const pages = {
  home: ["Tổng quan", LayoutDashboard],
  bookings: ["Lịch đặt phòng", CalendarDays],
  rooms: ["Phòng thí nghiệm", DoorOpen],
  devices: ["Thiết bị", Microscope],
  loans: ["Mượn trả", ArrowLeftRight],
  incidents: ["Sự cố", TriangleAlert],
  teams: ["Nhóm sinh viên", Users],
  report: ["Báo cáo", ChartColumn],
  users: ["Tài khoản", Users],
  settings: ["Cấu hình", Settings],
  notices: ["Thông báo", Bell],
  profile: ["Hồ sơ cá nhân", UserRound],
};
const labels = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  issued: "Đang mượn",
  returned: "Đã trả",
  cancelled: "Đã hủy",
  rejected: "Từ chối",
  lost: "Đã mất",
  open: "Mới báo",
  repair: "Đang sửa",
  resolved: "Đã xử lý",
  free: "Sẵn sàng",
  off: "Tạm ngưng",
  busy: "Đang dùng",
  late: "Quá hạn",
  active: "Hoạt động",
};
const pad = (v) => String(v).padStart(2, "0");
const day = (v) =>
  new Date(+new Date(v) + 7 * 3600000).toISOString().slice(0, 10);
const time = (v) =>
  new Date(+new Date(v) + 7 * 3600000).toISOString().slice(11, 16);
const local = (v) => day(v) + "T" + time(v);
const stamp = (v) =>
  local(v).split("T")[0].split("-").reverse().join("/") + " · " + time(v);
const ms = (s) => Date.parse(s + "+07:00");
const hour = 3600000;
const by = (a, id) => a.find((i) => i.id === +id) || {};
const tag = (s) => <span className={"tag " + s}>{labels[s]}</span>;
const ds = (d) => d.issue || d.loan || (d.active ? "free" : "off");
const live = (b) => ["pending", "approved"].includes(b.status);
const overdue = (l) => l.status === "issued" && Date.parse(l.due) < Date.now();
const available = (a, b) =>
  Date.parse(a.start_at) < b[1] && Date.parse(a.end_at) > b[0];
const idText = (i) => "#" + String(i).padStart(3, "0");
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const result = await r.json();
  if (!r.ok)
    throw Object.assign(
      new Error(
        typeof result.detail === "string"
          ? result.detail
          : "Kiểm tra lại các trường dữ liệu",
      ),
      { status: r.status },
    );
  return result;
}
function Scanner({ onScan }) {
  const video = useRef();
  const [err, error] = useState("");
  useEffect(() => {
    let closed = false,
      controls;
    import("@zxing/browser")
      .then(async ({ BrowserQRCodeReader }) => {
        if (closed) return;
        controls = await new BrowserQRCodeReader().decodeFromVideoDevice(
          undefined,
          video.current,
          (r) => {
            if (!closed && r) onScan(r.getText());
          },
        );
        if (closed) controls.stop();
      })
      .catch(() => error("Không mở được camera. Hãy nhập mã trên nhãn."));
    return () => {
      closed = true;
      controls?.stop();
    };
  }, []);
  return err ? <p>{err}</p> : <video ref={video} muted playsInline />;
}
function Brand() {
  return (
    <div className="brand">
      <span>
        <FlaskConical size={25} />
      </span>
      LabFlow
    </div>
  );
}
function App() {
  const [data, set] = useState(),
    [page, P] = useState("home"),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [modal, M] = useState(null),
    [v, V] = useState({}),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [scan, S] = useState(false),
    [nav, N] = useState(false),
    [toast, T] = useState(""),
    [range, R] = useState(7);
  const [auth, A] = useState({ email: "", password: "" });
  const seq = useRef(0);
  async function refresh() {
    const n = ++seq.current;
    try {
      const next = await api("state");
      if (n === seq.current) set(next);
    } catch (e) {
      if (n === seq.current) {
        if (e.status === 401) {
          set(null);
          M(null);
        } else E("Không kết nối được máy chủ");
      }
    }
  }
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => T(""), 2800);
      return () => clearTimeout(id);
    }
  }, [toast]);
  function go(p) {
    P(p);
    N(false);
    Q("");
    F("");
    M(null);
    E("");
    window.scrollTo(0, 0);
  }
  function open(k, obj = {}) {
    M(k);
    V(obj);
    S(false);
    E("");
  }
  async function send(path, body, msg = "Đã lưu thay đổi") {
    if (busy) return;
    B(true);
    E("");
    try {
      await api(path, body);
      M(null);
      if (["login", "logout"].includes(path)) {
        go("home");
        A({ email: "", password: "" });
      }
      await refresh();
      T(msg);
    } catch (e) {
      E(e.message);
      if (e.status === 409) await refresh();
    } finally {
      B(false);
    }
  }
  if (data === undefined) return <main>{err || "Đang tải LabFlow…"}</main>;
  if (!data)
    return (
      <div className="login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send("login", auth, "Đăng nhập thành công");
          }}
        >
          <Brand />
          <h1>Đăng nhập</h1>
          <p>Hệ thống quản lý phòng thí nghiệm</p>
          <label>
            Email
            <input
              required
              type="email"
              placeholder="ten@lab.edu.vn"
              value={auth.email}
              onChange={(e) => A({ ...auth, email: e.target.value })}
            />
          </label>
          <label>
            Mật khẩu
            <input
              required
              type="password"
              value={auth.password}
              onChange={(e) => A({ ...auth, password: e.target.value })}
            />
          </label>
          {err && <p className="error">{err}</p>}
          <button disabled={busy}>
            Đăng nhập <ArrowRight />
          </button>
        </form>
      </div>
    );
  const {
    me,
    users,
    teams,
    devices,
    rooms,
    loans,
    incidents,
    bookings,
    notices,
    settings,
  } = data;
  const admin = me.role === "admin",
    staff = admin || me.role === "staff",
    teacher = me.role === "teacher";
  const now = Date.now(),
    today = day(now),
    start = Math.ceil((now + 900000) / hour) * hour;
  const active = bookings.filter(live),
    upcoming = active.filter((b) => Date.parse(b.end_at) > now);
  const roomName = (id) => by(rooms, id).name,
    deviceName = (id) => by(devices, id).name;
  const roomStatus = (r) =>
    !r.active
      ? "off"
      : active.some(
            (b) =>
              b.room === r.id &&
              b.status === "approved" &&
              available(b, [now, now + 1]),
          )
        ? "busy"
        : "free";
  const reminders = [
    ...upcoming
      .filter(
        (b) =>
          b.status === "approved" &&
          (b.mine || b.member) &&
          Date.parse(b.start_at) < now + 24 * hour,
      )
      .map(
        (b) =>
          "Lịch thực hành · " + roomName(b.room) + " · " + stamp(b.start_at),
      ),
    ...loans
      .filter(
        (l) => l.status === "issued" && Date.parse(l.due) < now + 24 * hour,
      )
      .map(
        (l) =>
          (overdue(l) ? "Quá hạn" : "Sắp đến hạn") +
          " · " +
          deviceName(l.device) +
          " · " +
          stamp(l.due),
      ),
  ];
  const count = reminders.length + notices.filter((n) => !n.seen).length;
  const options = (a) => Object.fromEntries(a.map((x) => [x.id, x.name]));
  const add = {
    bookings: () =>
      open("bookings", {
        room: rooms.find((r) => r.active)?.id,
        size: 1,
        start_at: local(start),
        end_at: local(start + hour),
      }),
    rooms: () => open("rooms", { capacity: 20, active: true }),
    devices: () => open("devices", { room: rooms[0]?.id, active: true }),
    loans: () =>
      open("loans", {
        device: devices.find((d) => ds(d) === "free")?.id,
        due: local(now + 23 * hour),
      }),
    incidents: () =>
      open("incidents", {
        device: devices.find((d) => !d.issue)?.id,
        kind: "damage",
      }),
    teams: () => open("teams", { students: [] }),
    users: () => open("users", { role: "student", active: true }),
  };
  const titles = {
    bookings: "Đặt phòng",
    rooms: "Thêm phòng",
    devices: "Thêm thiết bị",
    loans: "Tạo phiếu mượn",
    incidents: "Báo sự cố",
    teams: "Tạo nhóm",
    users: "Thêm tài khoản",
    settings: "Cấu hình",
    profile: "Cập nhật hồ sơ",
    qr: "Nhãn thiết bị",
    issued: "Bàn giao thiết bị",
    returned: "Nhận lại thiết bị",
    resolve: "Xử lý sự cố",
  };
  const change = (k, value) => V((prev) => ({ ...prev, [k]: value }));
  function field(k, label, type = "text", opts = {}, required = true) {
    const props = {
      value: v[k] ?? "",
      required,
      onChange: (e) => change(k, e.target.value),
    };
    return (
      <label>
        {label}
        {type === "select" ? (
          <select {...props}>
            <option value="">Chọn {label.toLowerCase()}</option>
            {Object.entries(opts).map(([key, val]) => (
              <option key={key} value={key}>
                {val}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type}
            min={type === "number" ? 1 : undefined}
            minLength={type === "password" ? 8 : undefined}
            maxLength={150}
          />
        )}
      </label>
    );
  }
  const activeField = (
    <label className="inline">
      <input
        type="checkbox"
        checked={!!v.active}
        onChange={(e) => change("active", e.target.checked)}
      />{" "}
      Hoạt động
    </label>
  );
  const codeField = (
    <>
      {field("code", "Mã thiết bị")}
      <button type="button" className="light" onClick={() => S(!scan)}>
        <QrCode />
        {scan ? "Tắt camera" : "Quét QR"}
      </button>
      {scan && (
        <Scanner
          onScan={(code) => {
            change("code", code);
            S(false);
          }}
        />
      )}
    </>
  );
  function suggestions() {
    const a = ms(v.start_at),
      b = ms(v.end_at),
      duration = b - a;
    if (!(duration > 0 && a > now))
      return <p>Chọn khoảng thời gian trong tương lai.</p>;
    const list = rooms
      .filter((r) => r.active && r.capacity >= v.size)
      .map((r) => {
        let t = a;
        for (const item of active.filter((i) => i.room === r.id)) {
          if (available(item, [t, t + duration])) t = Date.parse(item.end_at);
        }
        return { ...r, t };
      })
      .sort((x, y) => x.t - y.t || x.capacity - y.capacity);
    const selected = list.find((r) => r.id == v.room);
    const best = list.filter((r) => r.id != v.room).slice(0, 2);
    if (selected?.t > a) best.unshift(selected);
    return (
      <div className="suggest">
        <b>
          {!selected
            ? "Phòng không phù hợp"
            : selected.t > a
              ? "Trùng lịch · Chọn giờ khác"
              : "Phòng trống đúng giờ"}
        </b>
        {best.map((r) => (
          <button
            className="light"
            type="button"
            key={r.id}
            onClick={() =>
              V({
                ...v,
                room: r.id,
                start_at: local(r.t),
                end_at: local(r.t + duration),
              })
            }
          >
            {r.name} · {r.capacity} chỗ · {stamp(r.t)}
          </button>
        ))}
      </div>
    );
  }
  function fields() {
    switch (modal) {
      case "bookings":
        return (
          <>
            {field("purpose", "Mục đích")}
            {teacher &&
              field("team", "Nhóm (tùy chọn)", "select", options(teams), false)}
            {field(
              "room",
              "Phòng",
              "select",
              options(rooms.filter((r) => r.active)),
            )}
            {field("size", "Số người", "number")}
            {field("start_at", "Bắt đầu", "datetime-local")}
            {field("end_at", "Kết thúc", "datetime-local")}
            <small>Giờ Việt Nam · Tối đa {settings.hours} giờ</small>
            {suggestions()}
          </>
        );
      case "loans":
        return (
          <>
            {field(
              "device",
              "Thiết bị",
              "select",
              Object.fromEntries(
                devices
                  .filter((d) => ds(d) === "free")
                  .map((d) => [d.id, d.code + " · " + d.name]),
              ),
            )}
            {field("due", "Hạn trả (GMT+7)", "datetime-local")}
            <small>Tối đa {settings.days} ngày</small>
          </>
        );
      case "rooms":
        return (
          <>
            {field("name", "Tên phòng")}
            {field("capacity", "Sức chứa", "number")}
            {activeField}
          </>
        );
      case "devices":
        return (
          <>
            {field("name", "Tên thiết bị")}
            {field("code", "Mã thiết bị")}
            {field("room", "Phòng", "select", options(rooms))}
            {activeField}
          </>
        );
      case "teams":
        return (
          <>
            {field("name", "Tên nhóm")}
            <b>Sinh viên</b>
            {users.map((x) => (
              <label key={x.id} className="inline">
                <input
                  type="checkbox"
                  checked={v.students.includes(x.id)}
                  onChange={(e) =>
                    change(
                      "students",
                      e.target.checked
                        ? [...v.students, x.id]
                        : v.students.filter((i) => i !== x.id),
                    )
                  }
                />
                {x.name} · {x.email}
              </label>
            ))}
          </>
        );
      case "incidents":
        return (
          <>
            {field(
              "device",
              "Thiết bị",
              "select",
              options(devices.filter((d) => !d.issue)),
            )}
            {field("kind", "Loại sự cố", "select", {
              loss: "Mất",
              damage: "Hư hỏng",
            })}
            {field("details", "Mô tả")}
          </>
        );
      case "resolve":
        return (
          <>
            {field("status", "Trạng thái", "select", {
              ...(v.kind === "loss"
                ? { lost: "Xác nhận mất và đóng phiếu mượn" }
                : { repair: "Đang sửa" }),
              resolved: "Đã xử lý, cho phép mượn lại",
            })}
            {field("note", "Ghi chú xử lý")}
          </>
        );
      case "settings":
        return (
          <>
            {field("hours", "Giờ tối đa mỗi lịch (1–24)", "number")}
            {field("days", "Ngày mượn tối đa (1–365)", "number")}
          </>
        );
      case "users":
      case "profile":
        return (
          <>
            {field("name", "Họ tên")}
            {field("email", "Email", "email")}
            {field(
              "password",
              v.id
                ? "Mật khẩu mới (để trống nếu giữ nguyên)"
                : "Mật khẩu (từ 8 ký tự)",
              "password",
              {},
              !v.id,
            )}
            {modal === "users" && (
              <>
                {field("role", "Vai trò", "select", roles)}
                {activeField}
              </>
            )}
          </>
        );
      case "qr":
        return (
          <div className="qr">
            <QRCodeSVG value={v.code} size={200} />
            <h2>{v.code}</h2>
            {v.name}
            <button type="button" onClick={() => window.print()}>
              <Printer />
              In nhãn
            </button>
          </div>
        );
      default:
        return (
          <>
            <b>
              {deviceName(v.device)} · {v.person}
            </b>
            {codeField}
          </>
        );
    }
  }
  function submit(e) {
    e.preventDefault();
    let x = { ...v };
    if (modal === "resolve")
      return send("incidents/" + v.id, { status: v.status, note: v.note });
    if (["issued", "returned"].includes(modal))
      return send("loans/" + v.id + "/action", { status: modal, code: v.code });
    for (const k of ["start_at", "end_at", "due"])
      if (x[k]) x[k] += ":00+07:00";
    if (!x.password) delete x.password;
    if (!x.team) delete x.team;
    if (modal === "profile") {
      delete x.id;
      delete x.role;
    }
    if (modal === "settings") delete x.id;
    for (const k of ["issue", "loan", "owner"]) delete x[k];
    send(modal, x);
  }

  function actions(kind, x) {
    const act = (s, title) => (
      <button
        disabled={busy}
        className={s === "approved" ? "mini" : "mini light"}
        onClick={() => send(kind + "/" + x.id + "/action", { status: s })}
      >
        {title}
      </button>
    );
    return (
      <div className="actions">
        {staff && x.status === "pending" && (
          <>
            {act("approved", "Duyệt")}
            {act("rejected", "Từ chối")}
          </>
        )}
        {live(x) &&
          (staff || x.mine || x.uid === me.id) &&
          (x.status === "pending" ||
            kind === "loans" ||
            Date.parse(x.start_at) > now) &&
          act("cancelled", "Hủy")}
        {staff &&
          kind === "loans" &&
          ["approved", "issued"].includes(x.status) && (
            <button
              className="mini"
              onClick={() =>
                open(x.status === "approved" ? "issued" : "returned", x)
              }
            >
              {x.status === "approved" ? "Bàn giao" : "Nhận trả"}
            </button>
          )}
      </div>
    );
  }
  function table(head, rows) {
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="empty">Không có dữ liệu phù hợp</p>}
      </div>
    );
  }
  function bookingTable(items) {
    return table(
      ["Phòng", "Thời gian", "Mục đích", "Trạng thái", "Thao tác"],
      items.map((b) => [
        <>
          <b>{roomName(b.room)}</b>
          <small>
            {idText(b.id)} · {b.size} người
          </small>
        </>,
        <>
          {time(b.start_at)} – {time(b.end_at)}
          <small>
            {stamp(b.start_at).slice(0, 10)}
            {day(b.start_at) !== day(b.end_at) && " – " + day(b.end_at)}
          </small>
        </>,
        <>
          {b.purpose}
          <small>
            {b.person} {b.team_name}
          </small>
        </>,
        tag(b.status),
        actions("bookings", b),
      ]),
    );
  }
  const issued = loans.filter((l) => l.status === "issued");
  const days = Array.from({ length: range }, (_, i) =>
    day(now - (range - i - 1) * 24 * hour),
  );
  const used = bookings.filter(
    (b) =>
      b.status === "approved" &&
      days.includes(day(b.start_at)) &&
      Date.parse(b.start_at) <= now,
  );
  const borrowed = loans.filter(
    (l) => l.issued && days.includes(day(l.issued)),
  );
  const stats = [
    ...rooms.map((r) => [
      "Phòng",
      r.name,
      used.filter((b) => b.room === r.id).length,
    ]),
    ...devices.map((d) => [
      "Thiết bị",
      d.code + " · " + d.name,
      borrowed.filter((l) => l.device === d.id).length,
    ]),
  ];
  const columns = ["Loại", "Tên", "Số lượt"];
  async function excel() {
    try {
      const { default: Excel } = await import("exceljs");
      const book = new Excel.Workbook(),
        sheet = book.addWorksheet("LabFlow");
      sheet.addRows([
        ["Báo cáo sử dụng", days[0] + " – " + today],
        columns,
        ...stats,
      ]);
      sheet.columns.forEach((c, i) => (c.width = [24, 48, 16][i]));
      sheet.getRow(2).font = { bold: true, color: { argb: "FF5146CC" } };
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([await book.xlsx.writeBuffer()]),
      );
      link.download = "LabFlow-" + today + ".xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    } catch {
      E("Không thể xuất Excel");
    }
  }
  function chart() {
    const values = days.map((d) => [
      used.filter((b) => day(b.start_at) === d).length,
      borrowed.filter((l) => day(l.issued) === d).length,
    ]);
    const max = Math.max(4, ...values.flat());
    return (
      <section className="chart">
        <div className="between">
          <h2>Lượt sử dụng</h2>
          <select value={range} onChange={(e) => R(+e.target.value)}>
            <option value="7">7 ngày qua</option>
            <option value="30">30 ngày qua</option>
          </select>
        </div>
        <div className="legend">
          <span>Phòng</span>
          <span>Thiết bị</span>
        </div>
        <div className="plot">
          {values.map(([a, b], i) => (
            <div
              key={i}
              title={days[i] + " · " + a + " phòng, " + b + " thiết bị"}
            >
              <i style={{ height: (a / max) * 100 + "%" }} />
              <i style={{ height: (b / max) * 100 + "%" }} />
              <small>
                {(range === 7 || i % 5 === 0) &&
                  days[i].slice(8) + "/" + days[i].slice(5, 7)}
              </small>
            </div>
          ))}
        </div>
      </section>
    );
  }
  function dashboard() {
    const free = devices.filter((d) => ds(d) === "free").length,
      loaned = devices.filter((d) => d.loan === "issued" && !d.issue).length;
    const a = (100 * free) / (devices.length || 1),
      b = a + (100 * loaned) / (devices.length || 1);
    const cards = [
      [
        "Phòng hoạt động",
        rooms.filter((r) => r.active).length,
        DoorOpen,
        "rooms",
        "Trên " + rooms.length + " phòng",
      ],
      [
        "Lịch hôm nay",
        active.filter((b) => day(b.start_at) === today).length,
        CalendarDays,
        "bookings",
        upcoming.filter((b) => b.status === "pending").length +
          " lịch sắp tới chờ duyệt",
      ],
      [
        "Đang cho mượn",
        issued.length,
        Layers,
        "loans",
        loans.filter(overdue).length + " phiếu quá hạn",
      ],
      [
        "Sự cố chưa đóng",
        incidents.filter((i) => i.status !== "resolved").length,
        TriangleAlert,
        "incidents",
        "Theo dõi xử lý",
      ],
    ];
    return (
      <>
        <div className="cards">
          {cards.map(([label, n, Icon, k, hint]) => (
            <section key={k} onClick={() => go(k)}>
              <div className="between">
                {label}
                <span className="tile">
                  <Icon />
                </span>
              </div>
              <strong>{pad(n)}</strong>
              <small>{hint}</small>
            </section>
          ))}
        </div>
        <div className="graphs">
          {chart()}
          <section>
            <h2>Tình trạng thiết bị</h2>
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(#6558df " +
                  a +
                  "%, #20b9a2 " +
                  a +
                  "% " +
                  b +
                  "%,#e8eaf3 " +
                  b +
                  "%)",
              }}
            >
              <div>
                <strong>{devices.length}</strong>
                <small>Thiết bị</small>
              </div>
            </div>
            {["Sẵn sàng", "Đang mượn", "Khác"].map((s, i) => (
              <div className="between key" key={s}>
                <span>{s}</span>
                <b>{[free, loaned, devices.length - free - loaned][i]}</b>
              </div>
            ))}
          </section>
        </div>
        <section className="panel">
          <div className="between">
            <h2>Lịch đang diễn ra và sắp tới</h2>
            <button className="link" onClick={() => go("bookings")}>
              Xem tất cả <ChevronRight />
            </button>
          </div>
          {bookingTable(upcoming.slice(0, 5))}
        </section>
      </>
    );
  }
  function content() {
    if (page === "home") return dashboard();
    if (page === "report")
      return (
        <>
          <div className="between">
            <p>
              {days[0]} – {today} · Lịch đã duyệt đến giờ bắt đầu và phiếu đã
              bàn giao
            </p>
            <div className="actions">
              <button onClick={excel}>
                <Download />
                Excel
              </button>
              <button className="light" onClick={() => window.print()}>
                <Printer />
                In / PDF
              </button>
            </div>
          </div>
          {chart()}
          <section className="panel">{table(columns, stats)}</section>
        </>
      );
    if (page === "profile" || page === "settings")
      return (
        <section>
          {page === "profile" ? (
            <>
              <h2>{me.name}</h2>
              <p>
                {me.email} · {roles[me.role]}
              </p>
            </>
          ) : (
            <p>
              Mỗi lịch tối đa {settings.hours} giờ. Mỗi phiếu mượn tối đa{" "}
              {settings.days} ngày.
            </p>
          )}
          <button
            onClick={() => open(page, page === "profile" ? me : settings)}
          >
            Chỉnh sửa
          </button>
        </section>
      );
    if (page === "notices")
      return (
        <section>
          <button onClick={() => send("read", {})}>
            <Check />
            Đánh dấu đã đọc
          </button>
          {reminders.map((s, i) => (
            <p key={i} className="notice">
              <Clock3 />
              {s}
            </p>
          ))}
          {notices.map((n) => (
            <p
              key={n.id}
              className="notice"
              style={{ fontWeight: n.seen ? 400 : 700 }}
            >
              {n.body}
              <small>{stamp(n.created)}</small>
            </p>
          ))}
          {!reminders.length && !notices.length && <p>Chưa có thông báo</p>}
        </section>
      );
    const edit = (x) => (
      <button className="mini light" onClick={() => open(page, x)}>
        Sửa
      </button>
    );
    const match = (x, s, hint = "") =>
      (!filter ||
        s === filter ||
        (filter === "mine" && (x.mine || x.member))) &&
      (Object.values(x).join(" ") + " " + hint)
        .toLowerCase()
        .includes(q.toLowerCase());
    const filters = {
      bookings: ["mine", "pending", "approved", "cancelled", "rejected"],
      loans: [
        "pending",
        "approved",
        "issued",
        "late",
        "returned",
        "lost",
        "cancelled",
        "rejected",
      ],
      incidents: ["open", "repair", "lost", "resolved"],
      rooms: ["free", "busy", "off"],
      devices: [
        "free",
        "issued",
        "off",
        "pending",
        "approved",
        "repair",
        "lost",
        "open",
      ],
    };
    let body;
    if (page === "bookings")
      body = bookingTable(
        bookings
          .filter((b) =>
            match(b, b.status, roomName(b.room) + " " + stamp(b.start_at)),
          )
          .sort(
            (a, b) =>
              Number(Date.parse(a.end_at) < now) -
              Number(Date.parse(b.end_at) < now),
          ),
      );
    if (page === "rooms")
      body = table(
        ["Tên phòng", "Sức chứa", "Hiện tại", "Lịch tiếp theo", "Thao tác"],
        rooms
          .filter((r) => match(r, roomStatus(r)))
          .map((r) => {
            const next = upcoming.find(
              (b) => b.room === r.id && Date.parse(b.start_at) > now,
            );
            return [
              <b>{r.name}</b>,
              r.capacity + " chỗ",
              tag(roomStatus(r)),
              next ? stamp(next.start_at) : "—",
              <div className="actions">
                {staff && edit(r)}
                <button
                  className="mini light"
                  onClick={() => {
                    go("bookings");
                    Q(r.name);
                  }}
                >
                  Xem lịch
                </button>
                {r.active && (
                  <button
                    className="mini"
                    onClick={() =>
                      open("bookings", {
                        room: r.id,
                        size: 1,
                        start_at: local(start),
                        end_at: local(start + hour),
                      })
                    }
                  >
                    Đặt phòng
                  </button>
                )}
              </div>,
            ];
          }),
      );
    if (page === "devices")
      body = table(
        ["Mã", "Tên thiết bị", "Phòng", "Trạng thái", "Thao tác"],
        devices
          .filter((d) => match(d, ds(d), roomName(d.room)))
          .map((d) => [
            d.code,
            <b>{d.name}</b>,
            roomName(d.room),
            tag(ds(d)),
            <div className="actions">
              <button className="mini light" onClick={() => open("qr", d)}>
                <QrCode />
                QR
              </button>
              {staff && edit(d)}
              {ds(d) === "free" && (
                <button
                  className="mini"
                  onClick={() =>
                    open("loans", { device: d.id, due: local(now + 23 * hour) })
                  }
                >
                  Mượn
                </button>
              )}
            </div>,
          ]),
      );
    if (page === "loans")
      body = table(
        [
          "Phiếu",
          "Thiết bị",
          "Người mượn",
          "Hạn trả",
          "Trạng thái",
          "Thao tác",
        ],
        loans
          .filter((l) =>
            match(
              l,
              overdue(l) ? "late" : l.status,
              deviceName(l.device) + " " + by(devices, l.device).code,
            ),
          )
          .map((l) => [
            idText(l.id),
            <>
              <b>{deviceName(l.device)}</b>
              <small>{by(devices, l.device).code}</small>
            </>,
            l.person,
            stamp(l.due),
            <>
              {tag(overdue(l) ? "late" : l.status)}
              {l.returned && <small>{stamp(l.returned)}</small>}
            </>,
            actions("loans", l),
          ]),
      );
    if (page === "incidents")
      body = table(
        ["Thiết bị", "Người báo", "Nội dung", "Trạng thái", "Ghi chú", ""],
        incidents
          .filter((i) => match(i, i.status, deviceName(i.device)))
          .map((i) => [
            deviceName(i.device),
            <>
              {i.person}
              <small>{stamp(i.created)}</small>
            </>,
            (i.kind === "loss" ? "Mất · " : "Hư · ") + i.details,
            tag(i.status),
            i.note,
            staff && i.status !== "resolved" && (
              <button
                className="mini"
                onClick={() => open("resolve", { id: i.id, kind: i.kind })}
              >
                Xử lý
              </button>
            ),
          ]),
      );
    if (page === "users")
      body = table(
        ["Họ tên", "Email", "Vai trò", "Trạng thái", ""],
        users
          .filter((x) => match(x))
          .map((x) => [
            x.name,
            x.email,
            roles[x.role],
            tag(x.active ? "active" : "off"),
            x.id !== me.id && edit(x),
          ]),
      );
    if (page === "teams")
      body = table(
        ["Tên nhóm", "Thành viên", ""],
        teams
          .filter((x) => match(x))
          .map((x) => [
            x.name,
            x.students.map((i) => by(users, i).name || "Đã khóa").join(", "),
            edit(x),
          ]),
      );
    return (
      <section className="panel">
        <div className="between">
          <div className="search">
            <Search />
            <input
              placeholder="Tìm kiếm…"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
          </div>
          {filters[page] && (
            <select value={filter} onChange={(e) => F(e.target.value)}>
              <option value="">Tất cả</option>
              {filters[page].map((s) => (
                <option key={s} value={s}>
                  {labels[s] || "Lịch của tôi"}
                </option>
              ))}
            </select>
          )}
        </div>
        {body}
      </section>
    );
  }
  const menu = [
    "home",
    "bookings",
    "rooms",
    "devices",
    "loans",
    "incidents",
    ...(teacher ? ["teams"] : []),
    ...(staff ? ["report"] : []),
    ...(admin ? ["users", "settings"] : []),
  ];
  const create = page === "home" ? "bookings" : page;
  return (
    <div className={"shell " + (modal === "qr" ? "printing" : "")}>
      {nav && <div className="shade" onClick={() => N(false)} />}
      <aside className={nav ? "show" : ""}>
        <Brand />
        <small>KHÔNG GIAN LÀM VIỆC</small>
        {menu.map((k) => {
          const [label, Icon] = pages[k];
          return (
            <button
              className={page === k ? "selected" : ""}
              key={k}
              onClick={() => go(k)}
            >
              <Icon />
              {label}
              {k === "incidents" &&
                incidents.some((i) => i.status !== "resolved") && <i />}
            </button>
          );
        })}
        <button className="logout" onClick={() => send("logout", {}, "")}>
          <LogOut />
          Đăng xuất
        </button>
      </aside>
      <header>
        <button className="mobile link" onClick={() => N(true)}>
          <Menu />
        </button>
        <span>LabFlow</span>
        <ChevronRight />
        {pages[page][0]}
        <button
          className="bell"
          aria-label="Thông báo"
          onClick={() => go("notices")}
        >
          <Bell />
          {count > 0 && <em>{count}</em>}
        </button>
        <button className="user" onClick={() => go("profile")}>
          <span>
            {me.name
              .split(" ")
              .slice(-2)
              .map((s) => s[0])
              .join("")}
          </span>
          <div>
            {me.name}
            <small>{roles[me.role]}</small>
          </div>
        </button>
      </header>
      <main>
        <div className="between title">
          <div>
            <h1>{pages[page][0]}</h1>
            <p>
              {new Intl.DateTimeFormat("vi-VN", {
                dateStyle: "full",
                timeZone: "Asia/Ho_Chi_Minh",
              }).format(now)}
              {!staff && " · Phiếu và sự cố cá nhân"}
            </p>
          </div>
          {add[create] && (staff || !["rooms", "devices"].includes(create)) && (
            <button onClick={add[create]}>
              <Plus />
              {titles[create]}
            </button>
          )}
        </div>
        {!modal && err && <p className="error">{err}</p>}
        {content()}
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open(null);
          }}
        >
          <form onSubmit={submit}>
            <div className="between">
              <h2>
                {v.id && ["rooms", "devices", "users", "teams"].includes(modal)
                  ? "Chỉnh sửa"
                  : titles[modal]}
              </h2>
              <button
                type="button"
                className="link"
                aria-label="Đóng"
                onClick={() => open(null)}
              >
                <X />
              </button>
            </div>
            {fields()}
            {err && <p className="error">{err}</p>}
            {modal !== "qr" && (
              <button disabled={busy}>{busy ? "Đang lưu…" : "Xác nhận"}</button>
            )}
          </form>
        </div>
      )}
      {toast && (
        <div className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
