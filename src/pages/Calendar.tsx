import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays, startOfWeek, format } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  CalendarDays,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
  Video,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useAction } from "../lib/api";
import { useSession } from "../lib/session";
import {
  PageHeading,
  Modal,
  Busy,
  Empty,
  ExternalLink,
  CompanyMark,
} from "../components/ui";
import type { Meeting } from "../../shared/domain";
export function CalendarPage() {
  const { data } = useWorkspace(),
    { config } = useSession(),
    [offset, setOffset] = useState(0),
    [booking, setBooking] = useState(false),
    sync = useAction<{ events: Meeting[] }>(),
    [googleEvents, setGoogleEvents] = useState<Meeting[]>([]),
    [chosen, setChosen] = useState<string | null>(null);
  if (!data) return null;
  const timezone = data.profile?.timezone || "Asia/Riyadh",
    today = formatInTimeZone(new Date(), timezone, "yyyy-MM-dd"),
    week = startOfWeek(addDays(new Date(`${today}T12:00:00`), offset * 7), {
      weekStartsOn: 0,
    }),
    days = Array.from({ length: 7 }, (_, i) => addDays(week, i)),
    events = [
      ...data.meetings,
      ...googleEvents.filter((g) => !data.meetings.some((m) => m.id === g.id)),
    ];
  const meetings = events
    .filter(
      (m) =>
        m.start &&
        (chosen
          ? formatInTimeZone(new Date(m.start), timezone, "yyyy-MM-dd") ===
            chosen
          : Date.parse(m.start) >= Date.now()),
    )
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return (
    <>
      <PageHeading
        title="Make room for a good conversation."
        description={`Your meetings, together in one place. All times shown in ${timezone}.`}
        action={
          <button
            className="button primary"
            onClick={() => setBooking(true)}
            disabled={!data.leads.length}
          >
            <Plus size={17} />
            Schedule a meeting
          </button>
        }
      />
      <div className="calendar-grid-layout">
        <section className="panel calendar-panel">
          <div className="panel-top">
            <h2>{format(week, "MMMM yyyy")}</h2>
            <div className="calendar-controls">
              <button
                className="button secondary compact"
                onClick={() => {
                  setOffset(0);
                  setChosen(null);
                }}
              >
                Today
              </button>
              <button
                className="icon-button"
                aria-label="Previous week"
                onClick={() => setOffset(offset - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Next week"
                onClick={() => setOffset(offset + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="week-grid">
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd"),
                dayEvents = events.filter(
                  (e) =>
                    e.start &&
                    formatInTimeZone(
                      new Date(e.start),
                      timezone,
                      "yyyy-MM-dd",
                    ) === key,
                );
              return (
                <div
                  className={`calendar-day ${key === today ? "today" : ""} ${chosen === key ? "chosen" : ""}`}
                  key={key}
                >
                  <button
                    className="day-select"
                    onClick={() => setChosen(chosen === key ? null : key)}
                    aria-label={`Show meetings on ${format(day, "MMMM d")}`}
                  >
                    <span>{format(day, "EEE")}</span>
                    <strong>{format(day, "d")}</strong>
                  </button>
                  <div className="day-events">
                    {dayEvents.map((e) => (
                      <button
                        className={`calendar-event ${e.status === "uncertain" ? "uncertain" : ""}`}
                        key={e.id}
                        onClick={() => setChosen(key)}
                      >
                        <span>
                          {formatInTimeZone(
                            new Date(e.start),
                            timezone,
                            "h:mm a",
                          )}
                        </span>
                        <strong>{e.title}</strong>
                        <small>{e.company}</small>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <i />
              {config.mode === "demo"
                ? "Sample & demo meetings"
                : "Workspace meetings"}
            </span>
            <span>
              <Clock3 size={13} />
              {timezone}
            </span>
          </div>
        </section>
        <aside className="panel calendar-aside">
          <span className="calendar-aside-icon">
            <CalendarDays size={26} />
          </span>
          <h3>From a useful introduction to a real conversation.</h3>
          <p>
            Confirm a time with your buyer, then create an invitation. Jordy
            checks for conflicts before booking.
          </p>
          <div className="connection-status">
            <i className={data.googleConnected ? "connected" : ""} />
            {config.mode === "demo"
              ? "Simulated calendar"
              : data.googleConnected
                ? "Google Calendar connected"
                : "Google Calendar not connected"}
          </div>
          {config.mode === "demo" ? (
            <Link to="/app/connections" className="text-link">
              Set up live tools <ArrowUpRight size={15} />
            </Link>
          ) : data.googleConnected ? (
            <button
              className="button secondary full-width"
              disabled={sync.isPending}
              onClick={() =>
                sync.mutate(
                  { path: "/google/workspace", method: "GET" },
                  {
                    onSuccess: (r) => {
                      setGoogleEvents(r.events);
                      toast.success("Calendar synced.");
                    },
                  },
                )
              }
            >
              {sync.isPending ? (
                <Busy text="Syncing…" />
              ) : (
                <>
                  <RefreshCw size={16} />
                  Sync Calendar
                </>
              )}
            </button>
          ) : (
            <Link to="/app/connections" className="button primary">
              Connect Calendar
            </Link>
          )}
        </aside>
      </div>
      <section className="panel meeting-list-panel">
        <div className="panel-top">
          <h2>
            {chosen
              ? `Meetings on ${format(new Date(`${chosen}T12:00:00`), "MMMM d")}`
              : "Upcoming conversations"}
          </h2>
          <span className="count-pill">{meetings.length}</span>
          {chosen && (
            <button className="text-link" onClick={() => setChosen(null)}>
              Show all upcoming
            </button>
          )}
        </div>
        {meetings.length ? (
          meetings.map((m, i) => (
            <article className="meeting-row" key={m.id}>
              <div className="meeting-date">
                <strong>
                  {formatInTimeZone(new Date(m.start), timezone, "d")}
                </strong>
                <span>
                  {formatInTimeZone(new Date(m.start), timezone, "MMM")}
                </span>
              </div>
              <CompanyMark name={m.company} index={i} />
              <div className="meeting-info">
                <h3>{m.title}</h3>
                <span>
                  {m.company}{" "}
                  <span className="meeting-attendee">· {m.attendee}</span>
                </span>
                {m.status === "uncertain" && (
                  <small className="field-error">
                    Booking uncertain. Check Google Calendar before retrying.
                  </small>
                )}
              </div>
              <span className="meeting-time">
                <Clock3 size={14} />
                {formatInTimeZone(new Date(m.start), timezone, "h:mm a")} –{" "}
                {formatInTimeZone(new Date(m.end), timezone, "h:mm a")}
              </span>
              {m.link ? (
                <ExternalLink href={m.link}>View event</ExternalLink>
              ) : (
                <span className="badge neutral">
                  {m.source === "demo"
                    ? "Demo meeting"
                    : m.status === "booking"
                      ? "Booking…"
                      : "Calendar event"}
                </span>
              )}
            </article>
          ))
        ) : (
          <Empty
            title="A little space for your next opportunity."
            action={
              <button
                className="button primary"
                onClick={() => setBooking(true)}
                disabled={!data.leads.length}
              >
                <Plus size={16} />
                Schedule a meeting
              </button>
            }
          >
            No meetings in this view. Once you agree on a time with your buyer,
            create an invitation here.
          </Empty>
        )}
      </section>
      {booking && <MeetingDialog onClose={() => setBooking(false)} />}
    </>
  );
}
function MeetingDialog({ onClose }: { onClose: () => void }) {
  const { data } = useWorkspace(),
    { config } = useSession(),
    action = useAction(),
    [leadId, setLeadId] = useState(data?.leads[0]?.id || ""),
    [attendee, setAttendee] = useState(
      data?.leads[0]?.contacts[0]?.email || "",
    ),
    [title, setTitle] = useState("Discovery conversation"),
    [date, setDate] = useState(""),
    [minutes, setMinutes] = useState(data?.profile?.meetingMinutes || 30),
    [approved, setApproved] = useState(false),
    [requestId] = useState(() => crypto.randomUUID());
  if (!data) return null;
  const timezone = data.profile?.timezone || "Asia/Riyadh",
    demo = config.mode === "demo",
    connected = demo || data.googleConnected;
  return (
    <Modal
      open
      onClose={() => {
        if (!action.isPending) onClose();
      }}
      title="Schedule a conversation"
    >
      <form
        className="modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          const start = fromZonedTime(date, timezone);
          if (Number.isNaN(start.getTime()))
            return toast.error("Choose a valid meeting time.");
          action.mutate(
            {
              path: "/meetings",
              body: {
                requestId,
                leadId,
                attendee,
                title,
                start: start.toISOString(),
                minutes,
                approved,
              },
            },
            {
              onSuccess: () => {
                toast.success(
                  demo
                    ? "Demo meeting scheduled. No invitation was sent."
                    : "Meeting scheduled and invitation sent.",
                );
                onClose();
              },
            },
          );
        }}
      >
        <p>
          Choose a time you’ve agreed with your buyer. All times are in{" "}
          <strong>{timezone}</strong>.
        </p>
        <label htmlFor="meeting-company">
          Company
          <select
            id="meeting-company"
            value={leadId}
            onChange={(e) => {
              setLeadId(e.target.value);
              setAttendee(
                data.leads.find((l) => l.id === e.target.value)?.contacts[0]
                  ?.email || "",
              );
            }}
          >
            {data.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.company}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="meeting-attendee">
          Buyer’s email
          <input
            id="meeting-attendee"
            type="email"
            required
            value={attendee}
            onChange={(e) => setAttendee(e.target.value)}
            placeholder="buyer@company.com"
          />
        </label>
        <label htmlFor="meeting-title">
          Meeting title
          <input
            id="meeting-title"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="field-grid">
          <label htmlFor="meeting-date">
            Date & time
            <input
              id="meeting-date"
              type="datetime-local"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label htmlFor="meeting-duration">
            Duration
            <select
              id="meeting-duration"
              value={minutes}
              onChange={(e) =>
                setMinutes(Number(e.target.value) as typeof minutes)
              }
            >
              {[15, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="checkbox-label" htmlFor="meeting-approval">
          <input
            id="meeting-approval"
            type="checkbox"
            checked={approved}
            required
            onChange={(e) => setApproved(e.target.checked)}
          />
          <span>
            {demo
              ? "Approve creating a simulated demo meeting. No invitation will be sent."
              : "I have agreed this time with the buyer and approve sending a calendar invitation."}
          </span>
        </label>
        {!connected && (
          <div className="info-callout">
            <Video size={18} />
            <p>
              <Link to="/app/connections">Connect Google Calendar</Link> before
              creating an invitation.
            </p>
          </div>
        )}
        <div className="form-footer">
          <button
            type="button"
            className="button secondary"
            disabled={action.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="button primary"
            disabled={action.isPending || !approved || !connected}
          >
            {action.isPending ? (
              <Busy text="Checking & scheduling…" />
            ) : (
              <>
                <CalendarDays size={16} />
                {demo ? "Create demo meeting" : "Approve & send invitation"}
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
