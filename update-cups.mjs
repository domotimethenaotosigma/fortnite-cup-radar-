import { readFile, writeFile, appendFile } from "node:fs/promises";

const SCHEDULE_URL = "https://www.fortnite.com/competitive/schedule/?region=NAC";
const EXCLUDED = /ranked|cash cup|test cup|performance evaluation|practice cup/i;
const COSMETIC_REWARD = /cosmetic rewards?|outfit|back bling|pickaxe|emote|spray|wrap/i;

function plainText(value = "") {
  return value
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractScheduleEvents(html) {
  const headings = [...html.matchAll(/<h2 id="schedule-label-([^"]+)"[^>]*>/g)];
  const events = [];

  for (let i = 0; i < headings.length; i++) {
    const start = headings[i].index;
    const end = i + 1 < headings.length ? headings[i + 1].index : html.length;
    const group = html.slice(start, end);
    const date = headings[i][1].slice(0, 10);

    for (const match of group.matchAll(/<li data-fnui-part="clickable-box-root"[\s\S]*?<\/li>/g)) {
      const card = match[0];
      const url = card.match(/href="(https:\/\/www\.fortnite\.com\/competitive\/events\/[^"]+)"/)?.[1];
      const title = card.match(/id="schedule-event-name-[^"]+"[^>]*>[\s\S]*?<span[^>]*>([^<]+)<\/span>/)?.[1];
      const ariaLabel = card.match(/aria-label="([^"]+)"/)?.[1] || "";
      const time = ariaLabel.split(" - ")[0] || card.match(/<span[^>]*>(\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\s*[AP]M)<\/span>/)?.[1] || "";
      const image = card.match(/data-testid="schedule-event-hero-image"[\s\S]*?<img[^>]+src="([^"]+)"/)?.[1] || "";

      if (!url || !title || !/\bcup\b/i.test(title) || EXCLUDED.test(title)) continue;

      const parsedUrl = new URL(url);
      const round = parsedUrl.searchParams.get("round") || "";
      const region = round.match(/_(NAE|NAW|NAC|EU|BR|ASIA|ME|OCE)$/)?.[1] || "See Epic";
      const eventId = parsedUrl.pathname.split("/").filter(Boolean).pop();

      events.push({
        key: `${eventId}-${region}`,
        eventId,
        title: plainText(title),
        date,
        time,
        region,
        url,
        image
      });
    }
  }

  return events;
}

async function verifyCosmeticReward(event) {
  const response = await fetch(event.url, {
    headers: { "user-agent": "FortniteCupRadar/1.0 (official public schedule reader)" }
  });
  if (!response.ok) return null;

  const html = await response.text();
  const pageText = plainText(html);
  const detailsStart = pageText.toLowerCase().lastIndexOf("details");
  const details = detailsStart >= 0 ? pageText.slice(detailsStart, detailsStart + 5000) : pageText.slice(0, 5000);
  const match = details.match(COSMETIC_REWARD);
  if (!match) return null;

  return {
    ...event,
    verified: true,
    verification: "Epic's official Competitive Schedule plus the official event details page",
    rewardEvidence: details.slice(Math.max(0, match.index - 100), Math.min(details.length, match.index + 180)),
    sourceUrl: event.url
  };
}

async function main() {
  const response = await fetch(SCHEDULE_URL, {
    headers: { "user-agent": "FortniteCupRadar/1.0 (official public schedule reader)" }
  });
  if (!response.ok) throw new Error(`Epic schedule returned HTTP ${response.status}`);

  const html = await response.text();
  if (!html.includes("schedule-event-name-")) {
    throw new Error("Epic's schedule markup changed. The existing feed was left untouched.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = extractScheduleEvents(html).filter(event => event.date >= today);
  const uniqueUpcoming = [...new Map(upcoming.map(event => [event.key, event])).values()];

  const verified = [];
  for (let i = 0; i < uniqueUpcoming.length; i += 4) {
    const batch = uniqueUpcoming.slice(i, i + 4);
    const results = await Promise.all(batch.map(event =>
      verifyCosmeticReward(event).catch(() => null)
    ));
    verified.push(...results.filter(Boolean));
  }

  if (uniqueUpcoming.length > 0 && verified.length === 0) {
    throw new Error("Could not verify any upcoming cosmetic cups from their official event pages. Keeping the previous feed.");
  }

  const previous = JSON.parse(
    await readFile("cups.json", "utf8").catch(() => '{"events":[],"updatedAt":null}')
  );
  const previousKeys = new Set((previous.events || []).map(event => event.key));
  const newlyDetected = previous.updatedAt
    ? verified.filter(event => !previousKeys.has(event.key))
    : [];

  const feed = {
    source: SCHEDULE_URL,
    regionView: "NAC",
    updatedAt: new Date().toISOString(),
    verificationPolicy: "An event is listed only when it appears on Epic's official schedule and its official event details mention a cosmetic reward.",
    events: verified.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
  };

  await writeFile("cups.json", JSON.stringify(feed, null, 2) + "\n");
  await writeFile("new-cups.json", JSON.stringify(newlyDetected, null, 2) + "\n");

  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `new_count=${newlyDetected.length}\n`);
  }

  console.log(`Saved ${verified.length} verified upcoming cup entries; ${newlyDetected.length} newly detected.`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
