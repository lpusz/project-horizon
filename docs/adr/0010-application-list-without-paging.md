# 0010. Application list without paging

- Status: accepted
- Date: 2026-12-03

## Context
The project rules prefer cursor paging for lists. The applications list is a single user's personal pipeline (tens to a few hundred rows), and it offers six sort criteria plus a text search. A cursor would have to encode a (sort key, id) pair for each criterion, and the UI would need "load more" on top of a view that is meant to be scanned as a whole.

## Decision
`GET /api/applications` returns the whole filtered list, capped at 500 rows. Search and sorting happen in SQL; the sort field is a whitelisted enum and the search phrase is a bound parameter.

## Consequences
The list is one request and one render. A user with more than 500 matching applications silently loses the oldest by the chosen order, so revisit this and move to cursor paging when a user passes roughly 300 applications or when lists are shared between users.
