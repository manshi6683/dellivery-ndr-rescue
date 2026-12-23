
import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function App() {
  const [metrics, setMetrics] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [shipmentTimeline, setShipmentTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchDashboard = async () => {
    try {
      setError("");

      const [metricsResponse, conversationsResponse] =
        await Promise.all([
          fetch(`${API}/dashboard/metrics`),
          fetch(`${API}/conversations`)
        ]);

      if (!metricsResponse.ok || !conversationsResponse.ok) {
        throw new Error("Unable to load dashboard data");
      }

      const metricsData = await metricsResponse.json();
      const conversationsData = await conversationsResponse.json();

      setMetrics(metricsData.metrics);
      setConversations(conversationsData.conversations || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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

      setActionMessage(data.message);
      await fetchDashboard();

    } catch (err) {
      setActionMessage(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const openConversation = async (conversationId) => {
    try {
      setSelectedConversation(conversationId);
      const selected = conversations.find(
        (item) => item.id === conversationId
      );

      if (selected?.awb) {
        await fetchShipmentTimeline(selected.awb);
      }
      setMessages([]);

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


  const sendHumanReply = async () => {
    if (!replyText.trim() || !selectedConversation) return;

    try {
      setSendingReply(true);
      setError("");

      const response = await fetch(
        `${API}/conversations/${selectedConversation}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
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

  useEffect(() => {
    fetchDashboard();

    const interval = setInterval(fetchDashboard, 30000);

    return () => clearInterval(interval);
  }, []);

  // Search and status filtering
  const filteredConversations = conversations.filter((conversation) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (conversation.awb || "").toLowerCase().includes(search) ||
      (conversation.customer_name || "").toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "all" ||
      conversation.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const cards = [
    {
      title: "Total NDR",
      value: metrics?.total_ndr ?? "—",
      icon: "📦",
      color: "purple"
    },
    {
      title: "Active Conversations",
      value: metrics?.active_conversations ?? "—",
      icon: "💬",
      color: "blue"
    },
    {
      title: "Resolved Conversations",
      value: metrics?.resolved_conversations ?? "—",
      icon: "✓",
      color: "green"
    },
    {
      title: "Rescued Shipments",
      value: metrics?.rescued_shipments ?? "—",
      icon: "🚚",
      color: "orange"
    }
  ];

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

        <div className="nav-label">WORKSPACE</div>
        <div className="nav-item active"><span>▦</span> Overview</div>
        <div className="nav-item"><span>💬</span> Conversations</div>
        <div className="nav-item"><span>📦</span> Shipments</div>
        <div className="nav-item"><span>📊</span> Analytics</div>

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
            <h1>Operations Overview</h1>
            <p>Monitor and manage failed delivery recovery.</p>
          </div>

          <button className="refresh-btn" onClick={fetchDashboard}>
            ↻ Refresh
          </button>
        </header>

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

        {selectedConversation && (
          <section className="activity-section">
            <div className="section-heading">
              <div>
                <h2>Conversation #{selectedConversation}</h2>
                <p>Customer and AI conversation history</p>
              </div>

              <button
                className="refresh-btn"
                onClick={() => {
                  setSelectedConversation(null);
                  setMessages([]);
                  setReplyText("");
                }}
              >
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
                      {new Date(message.created_at).toLocaleString()}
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
        )}

        {selectedConversation && (
          <section className="activity-section">
            <div className="section-heading">
              <div>
                <h2>Shipment Timeline</h2>
                <p>Delivery events and status history</p>
              </div>
            </div>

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
        )}

        <section className="activity-section">

          <div className="section-heading">
            <div>
              <h2>Recent Conversations</h2>
              <p>Latest customer interactions</p>
            </div>

            <span className="live-label">
              <span className="status-dot"></span>
              LIVE DATA
            </span>
          </div>

          {actionMessage && (
            <div className="success-message">{actionMessage}</div>
          )}

          {error && (
            <div className="error-message">
              {error}. Please check that the backend is running.
            </div>
          )}

          {/* Search and Status Filter */}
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

          {loading ? (
            <p className="empty-state">Loading conversations...</p>
          ) : filteredConversations.length === 0 ? (
            <p className="empty-state">
              No matching conversations found.
            </p>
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
                  {filteredConversations.map((conversation) => (
                    <tr key={conversation.id}>
                      <td className="awb-cell">
                        <button
                          className="awb-link"
                          onClick={() => openConversation(conversation.id)}
                        >
                          {conversation.awb}
                        </button>
                      </td>

                      <td>{conversation.customer_name || "Customer"}</td>

                      <td>
                        {(conversation.language || "en").toUpperCase()}
                      </td>

                      <td>
                        <span
                          className={`status-badge ${conversation.status === "resolved"
                            ? "resolved"
                            : conversation.status === "opted_out"
                              ? "opted-out"
                              : "active"
                            }`}
                        >
                          {conversation.status}
                        </span>
                      </td>

                      <td>
                        {conversation.human_takeover
                          ? "Human Agent"
                          : "AI Agent"}
                      </td>

                      <td>
                        {new Date(
                          conversation.created_at
                        ).toLocaleDateString()}
                      </td>

                      <td>
                        {conversation.status === "active" && (
                          <button
                            className="refresh-btn"
                            disabled={actionLoading === conversation.id}
                            onClick={() =>
                              handleTakeover(
                                conversation.id,
                                conversation.human_takeover
                              )
                            }
                          >
                            {actionLoading === conversation.id
                              ? "Please wait..."
                              : conversation.human_takeover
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
        </section>

        <footer className="footer">
          Dellivery NDR Rescue · AI Operations Platform
        </footer>

      </main>
    </div>
  );
}

export default App;
