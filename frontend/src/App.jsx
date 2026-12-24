
import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function App() {
  const [metrics, setMetrics] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [activePage, setActivePage] = useState("Overview");

  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [shipmentTimeline, setShipmentTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchDashboard = async () => {
    try {
      setError("");

      const [metricsRes, conversationsRes, shipmentsRes] =
        await Promise.all([
          fetch(`${API}/dashboard/metrics`),
          fetch(`${API}/conversations`),
          fetch(`${API}/shipments`)
        ]);

      if (!metricsRes.ok || !conversationsRes.ok || !shipmentsRes.ok) {
        throw new Error("Unable to load dashboard data");
      }

      const metricsData = await metricsRes.json();
      const conversationsData = await conversationsRes.json();
      const shipmentsData = await shipmentsRes.json();

      setMetrics(metricsData.metrics || {});
      setConversations(conversationsData.conversations || []);
      setShipments(shipmentsData.shipments || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    const interval = setInterval(fetchDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchShipmentTimeline = async (awb) => {
    try {
      setTimelineLoading(true);
      setShipmentTimeline([]);

      const response = await fetch(
        `${API}/tms/shipments/${encodeURIComponent(awb)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load shipment timeline");
      }

      setShipmentTimeline(data.shipment?.timeline || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setTimelineLoading(false);
    }
  };

  const openConversation = async (conversationId) => {
    try {
      setSelectedConversation(conversationId);
      setMessages([]);
      setShipmentTimeline([]);

      const selected = conversations.find(
        (item) => item.id === conversationId
      );

      if (selected?.awb) {
        fetchShipmentTimeline(selected.awb);
      }

      const response = await fetch(
        `${API}/conversations/${conversationId}/messages`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load messages");
      }

      setMessages(data.messages || []);

    } catch (err) {
      setError(err.message);
    }
  };

  const handleTakeover = async (conversationId, isTakenOver) => {
    try {
      setActionLoading(conversationId);
      setActionMessage("");

      const action = isTakenOver ? "release" : "takeover";

      const response = await fetch(
        `${API}/conversations/${conversationId}/${action}`,
        { method: "PATCH" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Action failed");
      }

      setActionMessage(data.message || "Action completed successfully.");
      await fetchDashboard();

    } catch (err) {
      setActionMessage(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const sendHumanReply = async () => {
    if (!replyText.trim() || !selectedConversation) return;

    try {
      setSendingReply(true);
      setError("");

      const response = await fetch(
        `${API}/conversations/${selectedConversation}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: "human",
            message_text: replyText.trim()
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to send reply");
      }

      setReplyText("");
      await openConversation(selectedConversation);

    } catch (err) {
      setError(err.message);
    } finally {
      setSendingReply(false);
    }
  };

  const filteredConversations = conversations.filter((item) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (item.awb || "").toLowerCase().includes(search) ||
      (item.customer_name || "").toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "all" || item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const filteredShipments = shipments.filter((item) => {
    const search = searchTerm.toLowerCase();

    return (
      (item.awb || "").toLowerCase().includes(search) ||
      (item.customer_name || "").toLowerCase().includes(search) ||
      (item.status || "").toLowerCase().includes(search)
    );
  });

  const cards = [
    {
      title: "Total NDR",
      value: metrics?.total_ndr ?? 0,
      icon: "📦",
      color: "purple"
    },
    {
      title: "Active Conversations",
      value: metrics?.active_conversations ?? 0,
      icon: "💬",
      color: "blue"
    },
    {
      title: "Resolved Conversations",
      value: metrics?.resolved_conversations ?? 0,
      icon: "✓",
      color: "green"
    },
    {
      title: "Rescued Shipments",
      value: metrics?.rescued_shipments ?? 0,
      icon: "🚚",
      color: "orange"
    }
  ];

  const closeChat = () => {
    setSelectedConversation(null);
    setMessages([]);
    setShipmentTimeline([]);
    setReplyText("");
  };
  const analyticsStats = [
    {
      label: "Active",
      count: conversations.filter((c) => c.status === "active").length,
      color: "#3b82f6",
    },
    {
      label: "Resolved",
      count: conversations.filter((c) => c.status === "resolved").length,
      color: "#10b981",
    },
    {
      label: "Opted Out",
      count: conversations.filter((c) => c.status === "opted_out").length,
      color: "#f59e0b",
    },
  ];

  const totalConversations = conversations.length;

  const renderConversationTable = () => (
    <>
      <div className="filter-controls">
        <input
          type="text"
          placeholder="Search AWB or customer name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="resolved">Resolved</option>
          <option value="opted_out">Opted Out</option>
        </select>
      </div>

      <p className="filter-count">
        Showing {filteredConversations.length} of {conversations.length} conversations
      </p>

      {filteredConversations.length === 0 ? (
        <p className="empty-state">No matching conversations found.</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>AWB NUMBER</th>
                <th>CUSTOMER</th>
                <th>LANGUAGE</th>
                <th>STATUS</th>
                <th>HUMAN CONTROL</th>
                <th>CREATED AT</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredConversations.map((item) => (
                <tr key={item.id}>
                  <td className="awb-cell">
                    <button
                      className="awb-link"
                      onClick={() => openConversation(item.id)}
                    >
                      {item.awb}
                    </button>
                  </td>

                  <td>{item.customer_name || "Customer"}</td>
                  <td>{(item.language || "en").toUpperCase()}</td>

                  <td>
                    <span
                      className={`status-badge ${item.status === "resolved"
                        ? "resolved"
                        : item.status === "opted_out"
                          ? "opted-out"
                          : "active"
                        }`}
                    >
                      {item.status}
                    </span>
                  </td>

                  <td>
                    {item.human_takeover ? "Human Agent" : "AI Agent"}
                  </td>

                  <td>
                    {item.created_at
                      ? new Date(item.created_at).toLocaleDateString()
                      : "—"}
                  </td>

                  <td>
                    {item.status === "active" && (
                      <button
                        className="refresh-btn"
                        disabled={actionLoading === item.id}
                        onClick={() =>
                          handleTakeover(item.id, item.human_takeover)
                        }
                      >
                        {actionLoading === item.id
                          ? "Please wait..."
                          : item.human_takeover
                            ? "Release to AI"
                            : "Take Over"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );

  const renderShipments = () => (
    <section className="activity-section">
      <div className="section-heading">
        <div>
          <h2>All Shipments</h2>
          <p>Monitor shipment delivery status and NDR records.</p>
        </div>
        <span className="live-label">LIVE DATA</span>
      </div>

      <div className="filter-controls">
        <input
          type="text"
          placeholder="Search AWB, customer or status..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <p className="filter-count">
        Showing {filteredShipments.length} of {shipments.length} shipments
      </p>

      {loading ? (
        <p className="empty-state">Loading shipments...</p>
      ) : filteredShipments.length === 0 ? (
        <p className="empty-state">No shipments found.</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>AWB NUMBER</th>
                <th>CUSTOMER</th>
                <th>PHONE</th>
                <th>STATUS</th>
                <th>PAYMENT MODE</th>
                <th>CREATED AT</th>
              </tr>
            </thead>

            <tbody>
              {filteredShipments.map((item, index) => (
                <tr key={item.id || item.awb || index}>
                  <td className="awb-cell">{item.awb || "—"}</td>
                  <td>{item.customer_name || "Customer"}</td>
                  <td>{item.phone ? "••••••" : "—"}</td>
                  <td>
                    <span className="status-badge active">
                      {item.status || "Unknown"}
                    </span>
                  </td>
                  <td>{item.payment_mode || "—"}</td>
                  <td>
                    {item.created_at
                      ? new Date(item.created_at).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">D</div>
          <div>
            <h2>Dellivery</h2>
            <span>NDR RESCUE</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {["Overview", "Conversations", "Shipments", "Analytics"].map(
            (page) => (
              <button
                type="button"
                key={page}
                className={`nav-item ${activePage === page ? "active" : ""}`}
                onClick={() => {
                  setActivePage(page);
                  setSearchTerm("");
                  setStatusFilter("all");
                  closeChat();
                }}
              >
                <span>
                  {{
                    Overview: "▦",
                    Conversations: "💬",
                    Shipments: "📦",
                    Analytics: "📊",
                  }[page]}
                </span>
                {page}
              </button>
            )
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot"></span>
            System Operational
          </div>
          <p>AI-powered delivery recovery</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>
              {activePage === "Overview"
                ? "Operations Overview"
                : activePage}
            </h1>
            <p>
              {activePage === "Overview"
                ? "Monitor and manage failed delivery recovery."
                : `Manage and monitor ${activePage.toLowerCase()}.`}
            </p>
          </div>

          <button className="refresh-btn" onClick={fetchDashboard}>
            ↻ Refresh
          </button>
        </header>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {actionMessage && (
          <div className="success-message">
            {actionMessage}
          </div>
        )}

        {activePage === "Overview" && (
          <>
            <section className="welcome-section">
              <div>
                <span className="eyebrow">OPERATIONS CENTER</span>
                <h2>Delivery Rescue Dashboard</h2>
                <p>
                  Track NDR activity and monitor customer recovery operations
                  in real time.
                </p>
              </div>
              <div className="welcome-icon">🚀</div>
            </section>

            <section className="metrics-grid">
              {cards.map((card) => (
                <div className="metric-card" key={card.title}>
                  <div className={`metric-icon ${card.color}`}>
                    {card.icon}
                  </div>
                  <p>{card.title}</p>
                  <h2>{loading ? "..." : card.value}</h2>
                </div>
              ))}
            </section>

            <section className="activity-section">
              <div className="section-heading">
                <div>
                  <h2>Recent Conversations</h2>
                  <p>Latest customer interactions</p>
                </div>
                <button
                  className="refresh-btn"
                  onClick={() => setActivePage("Conversations")}
                >
                  View All
                </button>
              </div>
              {loading ? (
                <p className="empty-state">Loading conversations...</p>
              ) : (
                renderConversationTable()
              )}
            </section>
          </>
        )}

        {activePage === "Conversations" && (
          <>
            <section className="activity-section">
              <div className="section-heading">
                <div>
                  <h2>Customer Conversations</h2>
                  <p>Manage AI and human support interactions.</p>
                </div>
                <span className="live-label">LIVE DATA</span>
              </div>

              {loading ? (
                <p className="empty-state">Loading conversations...</p>
              ) : (
                renderConversationTable()
              )}
            </section>

            {selectedConversation && (
              <>
                <section className="activity-section">
                  <div className="section-heading">
                    <div>
                      <h2>Conversation #{selectedConversation}</h2>
                      <p>Customer and AI conversation history</p>
                    </div>
                    <button className="refresh-btn" onClick={closeChat}>
                      Close Chat
                    </button>
                  </div>

                  <div className="chat-container">
                    {messages.length === 0 ? (
                      <p className="empty-state">No messages found.</p>
                    ) : (
                      messages.map((message) => (
                        <div
                          key={message.id}
                          className={`chat-message ${message.sender}`}
                        >
                          <span className="chat-sender">
                            {message.sender === "customer"
                              ? "Customer"
                              : message.sender === "human"
                                ? "Human Agent"
                                : "AI Agent"}
                          </span>
                          <p>{message.message_text}</p>
                          <small>
                            {message.created_at
                              ? new Date(message.created_at).toLocaleString()
                              : ""}
                          </small>
                        </div>
                      ))
                    )}

                    <div className="chat-input-area">
                      <input
                        type="text"
                        placeholder="Type your reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        disabled={sendingReply}
                      />
                      <button
                        className="refresh-btn"
                        onClick={sendHumanReply}
                        disabled={sendingReply || !replyText.trim()}
                      >
                        {sendingReply ? "Sending..." : "Send Reply"}
                      </button>
                    </div>
                  </div>
                </section>

                <section className="activity-section">
                  <h2>Shipment Timeline</h2>
                  {timelineLoading ? (
                    <p className="empty-state">Loading timeline...</p>
                  ) : shipmentTimeline.length === 0 ? (
                    <p className="empty-state">No timeline events found.</p>
                  ) : (
                    <div className="timeline-list">
                      {shipmentTimeline.map((event, index) => (
                        <div className="timeline-item" key={index}>
                          <span className="timeline-dot"></span>
                          <div>
                            <strong>{event.event}</strong>
                            <p>{event.detail || "No additional details"}</p>
                            <small>
                              {event.at
                                ? new Date(event.at).toLocaleString()
                                : "Time unavailable"}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {activePage === "Shipments" && renderShipments()}

        {activePage === "Analytics" && (
          <>
            <section className="metrics-grid">
              {cards.map((card) => (
                <div className="metric-card" key={card.title}>
                  <div className={`metric-icon ${card.color}`}>
                    {card.icon}
                  </div>
                  <p>{card.title}</p>
                  <h2>{loading ? "..." : card.value}</h2>
                </div>
              ))}
            </section>

            <section className="activity-section">
              <div className="section-heading">
                <div>
                  <h2>Conversation Analytics</h2>
                  <p>Current conversation status distribution.</p>
                </div>
                <span className="live-label">LIVE ANALYTICS</span>
              </div>

              {analyticsStats.map((item) => {
                const percentage =
                  totalConversations > 0
                    ? (item.count / totalConversations) * 100
                    : 0;

                return (
                  <div className="analytics-card" key={item.label}>
                    <div className="analytics-card-heading">
                      <strong>{item.label}</strong>
                      <span>{item.count} conversations</span>
                    </div>

                    <div className="analytics-progress">
                      <div
                        style={{
                          width: `${percentage}%`,
                          background: item.color,
                        }}
                      />
                    </div>

                    <small>{percentage.toFixed(1)}%</small>
                  </div>
                );
              })}

              <div className="filter-count">
                Total conversations: {totalConversations}
                {" · "}
                Total shipments: {shipments.length}
              </div>
            </section>
          </>
        )}
        <footer className="footer">
          Dellivery NDR Rescue · AI Operations Platform
        </footer>
      </main>
    </div>
  );
}

export default App;
