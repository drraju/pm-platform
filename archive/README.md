# Archive

Code in this folder is retired. It is not imported by the application and it is not part of the build.

The routes people already bookmarked still exist. They open the current screen:

| Old address | Opens |
| --- | --- |
| `/dashboard` | The person's landing screen. Today, when that address was still treated as home |
| `/portfolio`, `/executive` | Programs |
| `/calendar`, `/risks`, `/issues`, `/raid` | Projects |
| `/tasks`, `/daily-review`, `/ai-playground` | Today |

## What is here

| Path | Why it left the app |
| --- | --- |
| `frontend/app/dashboard-page.tsx` | The old Home scorecard. Today replaced it. |
| `frontend/components/dashboard/` | The cards and lists that scorecard rendered. |
| `frontend/features/dashboard/` | The client wrapper for that scorecard. |
| `frontend/features/calendar/` | The enterprise calendar editor. The Calendar menu was removed, and `/calendar` opens Projects. |
