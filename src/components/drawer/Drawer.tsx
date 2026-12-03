import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { initialState } from "@/lib/run/state";
import type { DrawerTab } from "@/lib/schema";
import { ColophonPanel } from "./ColophonPanel";
import { McpPanel } from "./McpPanel";
import { WelcomePane } from "./WelcomePane";

// Spec 02 section 1, spec 03 section 5, spec 07 section 3.9: the drawer, closed, with its tab bar,
// the status line and the four panels. The Answer panel holds the welcome pane. DrawerTabs (U-7)
// switches the tabs and opens it; without JavaScript the <noscript> style shows every panel.
export function Drawer(): ReactNode {
  const { ui } = registry.config;
  // The Trace tab counts the run's events; in the server's HTML no run has happened.
  const traceCount = initialState().events.length;
  const panels: Record<DrawerTab, ReactNode> = {
    answer: <WelcomePane />,
    trace: <p className="empty type-rule">{ui.trace.empty}</p>,
    mcp: <McpPanel />,
    colophon: <ColophonPanel />,
  };
  return (
    <section
      className="drawer"
      data-region="drawer"
      data-drawer="closed"
      aria-label={ui.drawer.label}
    >
      <div className="drawer__h">
        <div className="dtabs" role="tablist" aria-label={ui.drawer.tabsLabel}>
          {ui.drawer.tabs.map(({ tab, label }, index) => (
            <button
              className="dtab type-mono-badge"
              type="button"
              role="tab"
              key={tab}
              id={`tab-${tab}`}
              data-tab={tab}
              aria-selected={index === 0}
              aria-controls={`panel-${tab}`}
              tabIndex={index === 0 ? 0 : -1}
            >
              {label}
              {tab === "trace" ? (
                <>
                  {" "}
                  · <span>{traceCount}</span>
                </>
              ) : null}
            </button>
          ))}
        </div>
        <span className="dstat type-mono-badge" data-part="drawer-status">
          {ui.drawer.status}
        </span>
        <button className="dtog" type="button" aria-label={ui.drawer.toggle} aria-expanded="false">
          ▴
        </button>
      </div>
      <div className="drawer__b">
        {ui.drawer.tabs.map(({ tab, label }, index) => (
          <div
            className="pane"
            key={tab}
            id={`panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            hidden={index !== 0}
          >
            <h2 className="pane__h type-mono-badge">{label}</h2>
            {panels[tab]}
          </div>
        ))}
      </div>
    </section>
  );
}
