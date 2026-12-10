# 0019. Live classes: a video that YouTube says is live

Date: 2026-12-09. Status: accepted.

## Context

The centre teaches some classes live on YouTube and wants Home to show a class "when it is running, just like YouTube shows". Videos already play inside the app from a YouTube link; a live stream has a link too, and after the stream ends YouTube keeps the recording under the same link.

## Decision

1. **A live class is a lesson, not a new kind of thing.** `lessons` gains `live_status` (`upcoming`, `live`, or null) and `live_starts_at`. Staff add the stream's link to a unit the way they add any video. The class has a place in a course, the course's access rules, the lesson page with its comments, and after the stream it is simply the recording, in the same place, with nothing to move.
2. **YouTube decides whether it is on.** A clock would show "live" for a teacher who starts late and after one who stops early. The `live-status` edge function asks the YouTube Data API (`videos.list`, one unit for up to 50 streams) and writes the answer; `nextLiveState` is the whole decision and is unit-tested.
3. **Clients trigger the check; the database rations it.** There is no scheduler. Home calls `live-status` once a minute while it is in front and a class is on or due (`needsLiveCheck`); `claim_live_check` hands out one turn in 45 seconds, so a class of thirty phones costs one request, about 80 an hour at most, against a daily allowance of 10,000 shared with adding videos.
4. **The app reads `live_lessons()`**, which runs as the caller, so a class in a course a student cannot open is not announced to them.

## Consequences

- With nobody on Home, nobody asks, and a class that ended stays marked live until the next student opens Home; the first call then corrects it within a minute. Acceptable: the mark is only seen by someone who is looking.
- YouTube lets a live stream play inside another app only for channels with "advanced features". The centre must check its channel once (PLAN, section 17); the app cannot tell in advance, and the player shows YouTube's own "cannot be played" message.
- A stream still "upcoming" a day after its time is given up on and becomes an ordinary video.
- Builds 12 and older know nothing of the columns: they list the class as a video and play it, with no LIVE mark.
- No notification when a class starts (ADM-28, with push notifications).

## Alternatives considered

- **Staff type a start and an end time:** no API, but wrong whenever the class does not keep to its time, and one more form.
- **Watch the centre's channel for any live stream** (`search.list` by channel): 100 units a request, so a minute-by-minute watch would use the day's allowance in under two hours.
- **A scheduled job** (pg_cron and pg_net): keeps the mark right with nobody on Home, at the cost of a second moving part and a request every minute of every day. Worth it only once classes are frequent.
