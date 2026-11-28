An edge between the agent and a node, and the signal packet that travels it.

- An edge is a 1px path in `color-border-subtle`. While its node is active it takes the node's signal colour at 40%.
- A packet leaves on `tool-call` and returns on `tool-result`. It is a small element moved along the edge with `offset-path`, animating `offset-distance` only, for `duration-packet` with `ease-packet`. The duration is the same for every edge.
- The idle heartbeat is the same packet at `opacity-heartbeat`, lasting `duration-heartbeat`, every 6 to 8 seconds.
- Under reduced motion there is no packet and no heartbeat; the states change at once.
- Never SMIL: a test must be able to read the animation, and CSS must be able to switch it off.
