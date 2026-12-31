"use strict";
// Parse quoted fields without guessing the delimiter or dropping malformed rows.
function readCSV(text, required) {
  const rows = [];
  let row = [],
    field = "",
    quoted = false,
    closed = false;
  const endField = () => {
    row.push(field);
    field = "";
    closed = false;
  };
  const endRow = () => {
    endField();
    if (row.length > 1 || row[0].trim()) rows.push(row);
    row = [];
  };
  text = text.replace(/^\uFEFF/, "");
  if (text.length > 12000000)
    throw Error("Split the input into files below 12 million characters.");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c != '"') field += c;
      else if (text[i + 1] == '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === ",") endField();
    else if (c === "\n" || c === "\r") {
      endRow();
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else if (closed)
      throw Error(
        "Unexpected character after a closing quote at record " +
          (rows.length + 1),
      );
    else if (c === '"') {
      if (field) throw Error("Unexpected quote at record " + (rows.length + 1));
      quoted = true;
    } else field += c;
  }
  if (quoted) throw Error("Unclosed CSV quote");
  endRow();
  const headers = (rows.shift() || []).map((x) => x.trim().toLowerCase());
  if (!rows.length)
    throw Error("Include the header and at least one data row.");
  if (new Set(headers).size !== headers.length || headers.includes(""))
    throw Error("Use unique, nonempty headers.");
  for (const h of required)
    if (!headers.includes(h)) throw Error("Missing column " + h);
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw Error("Wrong column count at record " + (i + 2));
    return Object.fromEntries(headers.map((h, j) => [h, values[j].trim()]));
  });
}
function csv(rows) {
  const quote = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[\s\x00-\x1f]*[=+@\-＝＋＠－]/u.test(s))
      s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const keys = Object.keys(rows[0]);
  return (
    [keys, ...rows.map((r) => keys.map((k) => r[k]))]
      .map((line) => line.map(quote).join(","))
      .join("\r\n") + "\r\n"
  );
}
function run(text, settings = {}) {
  const opts = Object.fromEntries(
    Object.entries(info.options).map(([key, [, defaultValue]]) => [
      key,
      settings[key] ?? defaultValue,
    ]),
  );
  for (const key of Object.keys(settings))
    if (!Object.hasOwn(info.options, key)) throw Error("Unknown option " + key);
  const rows = readCSV(text, info.columns);
  const results = analyze(rows, opts);
  if (!results.length) throw Error("No reportable records.");
  return results;
}
const info = {
  slug: "send-cap",
  name: "Send Cap",
  description:
    "Simulate a rolling contact limit across overlapping campaign calendars before scheduling the next send.",
  options: { hours: ["Window in hours", "24"], limit: ["Maximum sends", "2"] },
  example:
    "contact,at,event,campaign\nc1,2026-03-01T12:00:00Z,sent,welcome\nc1,2026-03-01T17:00:00Z,planned,news\nc1,2026-03-01T18:00:00Z,planned,offer\nc1,2026-03-02T12:00:00Z,planned,reminder\n",
  columns: ["contact", "at", "event", "campaign"],
  guide:
    "Include full history for the rolling window. Held rows do not consume a slot. Recheck the schedule after moving a send.",
};
function analyze(rows, { hours, limit }) {
  const window = integer(hours, 1, 8760) * 3600000,
    cap = integer(limit, 1, 100000);
  const timeline = rows
    .map(({ contact, at, event, campaign }, i) => {
      if (!contact || !campaign || !["sent", "planned"].includes(event))
        throw Error("Check contact, campaign and event at record " + (i + 2));
      return { contact, at, event, campaign, i, time: timestamp(at) };
    })
    .sort(
      (a, b) =>
        a.time - b.time ||
        Number(b.event === "sent") - Number(a.event === "sent") ||
        a.i - b.i,
    );
  const history = new Map();
  const firstPlan = timeline.find((r) => r.event === "planned");
  if (
    !firstPlan ||
    timeline.some((r) => r.event === "sent" && r.time > firstPlan.time)
  )
    throw Error("Include planned rows after all historical sends.");
  const out = [];
  for (const row of timeline) {
    const { contact, at, event, campaign, time } = row;
    if (!history.has(contact)) history.set(contact, { times: [], start: 0 });
    const h = history.get(contact);
    while (h.start < h.times.length && h.times[h.start] <= time - window)
      h.start++;
    const count = h.times.length - h.start;
    const held = count >= cap;
    if (event === "planned")
      out.push({
        contact,
        campaign,
        at,
        decision: held ? "hold" : "within_cap",
        prior_sends: count,
        recheck_after: held
          ? new Date(h.times[h.times.length - cap] + window).toISOString()
          : "",
      });
    if (event === "sent" || !held) h.times.push(time);
  }
  return out;
}
function integer(value, min, max) {
  if (!/^\d+$/.test(value) || +value < min || +value > max)
    throw Error("Expected an integer from " + min + " to " + max + ".");
  return +value;
}
function day(value) {
  const t = Date.parse(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    !Number.isFinite(t) ||
    new Date(t).toISOString().slice(0, 10) !== value
  )
    throw Error("Enter valid dates as YYYY-MM-DD.");
  return t;
}
function timestamp(value) {
  day(value.slice(0, 10));
  if (!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/.test(value))
    throw Error("Use UTC timestamps such as 2026-01-01T09:00:00Z.");
  return Date.parse(value);
}

if (typeof module !== "undefined") module.exports = { run, info, csv, readCSV };
