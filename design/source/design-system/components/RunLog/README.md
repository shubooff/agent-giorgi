Two views of the same run: raw trace rows for the `AGENT TRACE` mode, and the ordered timeline that replaces the graph on a phone.

- A trace row shows a time offset, the event's name, and its payload as JSON. Raw events only: any total on screen is a field of an event, nothing is summed in the browser.
- The timeline is an ordered list and doubles as the screen-reader log of a run on desktop.
- A step's connector fills by `transform: scaleY()` for `duration-packet`, the mobile stand-in for a packet.
- The consumer provides: the events.
