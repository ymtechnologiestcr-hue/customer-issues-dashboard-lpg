import { useEffect, useState } from "react";
import {
  createBasicSafetyCheck,
  deleteBasicSafetyCheck,
  fetchBasicSafetyChecks,
  lookupTransferCustomer,
} from "../services/complaintsApi";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const computeNextDueDate = (dateStr, years) => {
  if (!dateStr) return "";
  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${y + Number(years || 5)}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export default function BasicSafetyCheck() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [form, setForm] = useState({
    checkDate: todayIso(),
    consumerNumber: "",
    consumerName: "",
    customerId: null,
    checkIntervalYears: 5,
    tubeChanged: false,
    itemsChanged: "",
    conductedBy: "",
    remarks: "",
  });

  const loadChecks = async () => {
    setLoading(true);
    try {
      const data = await fetchBasicSafetyChecks({ search, startDate, endDate });
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load basic safety checks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChecks();
  }, []);

  const handleLookup = async () => {
    const num = form.consumerNumber.trim();
    if (!num) return;
    setLookupLoading(true);
    setError("");
    try {
      const record = await lookupTransferCustomer({ consumerNumber: num });
      if (record) {
        setForm((prev) => ({
          ...prev,
          customerId: record.existing_customer_id || record.customer_id || record.id || null,
          consumerName: record.name || record.customer_name || prev.consumerName,
        }));
      } else {
        setError(`No customer found for Consumer Number: ${num}`);
      }
    } catch {
      setError("Customer lookup failed — you can still type the Consumer Name manually.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!form.consumerNumber.trim() || !form.consumerName.trim()) {
      setError("Consumer Number and Consumer Name are required.");
      return;
    }
    setSubmitting(true);
    try {
      await createBasicSafetyCheck({
        checkDate: form.checkDate,
        consumerNumber: form.consumerNumber.trim(),
        consumerName: form.consumerName.trim(),
        customerId: form.customerId,
        checkIntervalYears: Number(form.checkIntervalYears) === 3 ? 3 : 5,
        tubeChanged: form.tubeChanged,
        itemsChanged: form.itemsChanged.trim(),
        conductedBy: form.conductedBy.trim(),
        remarks: form.remarks.trim(),
      });
      setSuccess("Basic safety check recorded successfully.");
      setForm({
        checkDate: todayIso(),
        consumerNumber: "",
        consumerName: "",
        customerId: null,
        checkIntervalYears: 5,
        tubeChanged: false,
        itemsChanged: "",
        conductedBy: "",
        remarks: "",
      });
      await loadChecks();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to save basic safety check.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this Basic Safety Check record?")) return;
    try {
      await deleteBasicSafetyCheck(id);
      await loadChecks();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete record.");
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Date",
      "Consumer Number",
      "Consumer Name",
      "Interval (Years)",
      "Tube Changed",
      "Items Changed",
      "Conducted By",
      "Next Due Date",
      "Remarks",
    ];
    const escapeCell = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const csvLines = [
      headers.map(escapeCell).join(","),
      ...rows.map((r) =>
        [
          r.date,
          r.consumerNumber,
          r.consumerName,
          r.checkIntervalYears,
          r.tubeChanged ? "Yes" : "No",
          r.itemsChanged,
          r.conductedBy,
          r.nextDueDate || "",
          r.remarks,
        ]
          .map(escapeCell)
          .join(",")
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Basic_Safety_Checks_${todayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const nextDuePreview = computeNextDueDate(form.checkDate, form.checkIntervalYears);

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <article className="transfer-form-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div>
            <h3 style={{ margin: 0 }}>Basic Safety Check (BSC)</h3>
            <p className="muted" style={{ margin: "0.25rem 0 0" }}>
              Record 3-year or 5-year premise safety inspections, tube changes, and items replaced.
            </p>
          </div>
          {nextDuePreview ? (
            <span className="payment-chip paid">Next Due: {nextDuePreview}</span>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          <div className="transfer-fields two-column">
            <div>
              <label>Check Date *</label>
              <input
                type="date"
                value={form.checkDate}
                onChange={(e) => setForm((p) => ({ ...p, checkDate: e.target.value }))}
                required
              />
            </div>
            <div>
              <label>Check Interval *</label>
              <select
                value={form.checkIntervalYears}
                onChange={(e) => setForm((p) => ({ ...p, checkIntervalYears: Number(e.target.value) }))}
              >
                <option value={5}>5 Years (Mandatory Check)</option>
                <option value={3}>3 Years</option>
              </select>
            </div>
          </div>

          <div className="transfer-fields two-column">
            <div>
              <label>Consumer Number *</label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  value={form.consumerNumber}
                  onChange={(e) => setForm((p) => ({ ...p, consumerNumber: e.target.value, customerId: null }))}
                  placeholder="Enter Consumer Number"
                  style={{ flex: 1 }}
                  required
                />
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleLookup}
                  disabled={lookupLoading || !form.consumerNumber.trim()}
                >
                  {lookupLoading ? "..." : "Lookup"}
                </button>
              </div>
            </div>
            <div>
              <label>Consumer Name *</label>
              <input
                value={form.consumerName}
                onChange={(e) => setForm((p) => ({ ...p, consumerName: e.target.value }))}
                placeholder="Customer Full Name"
                required
              />
            </div>
          </div>

          <div className="transfer-fields two-column">
            <div>
              <label>Items Changed</label>
              <input
                value={form.itemsChanged}
                onChange={(e) => setForm((p) => ({ ...p, itemsChanged: e.target.value }))}
                placeholder="e.g. Suraksha hose, Clamp, Regulator"
              />
            </div>
            <div>
              <label>Conducted By</label>
              <input
                value={form.conductedBy}
                onChange={(e) => setForm((p) => ({ ...p, conductedBy: e.target.value }))}
                placeholder="Mechanic / Staff Name"
              />
            </div>
          </div>

          <div className="transfer-fields">
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.tubeChanged}
                onChange={(e) => setForm((p) => ({ ...p, tubeChanged: e.target.checked }))}
              />
              <span>Safety Tube (Suraksha Hose) Changed</span>
            </label>
          </div>

          <div className="transfer-fields">
            <label>Remarks</label>
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
              placeholder="Inspection observations or notes..."
            />
          </div>

          {error ? <p style={{ color: "#dc2626", fontWeight: 600, margin: 0 }}>{error}</p> : null}
          {success ? <p style={{ color: "#15803d", fontWeight: 600, margin: 0 }}>{success}</p> : null}

          <div className="transfer-actions">
            <button type="submit" className="primary-btn" disabled={submitting}>
              {submitting ? "Saving..." : "Save Basic Safety Check"}
            </button>
          </div>
        </form>
      </article>

      <article className="transfer-form-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
          <div>
            <h3 style={{ margin: 0 }}>Basic Safety Check Report</h3>
            <p className="muted" style={{ margin: "0.2rem 0 0" }}>
              Total Records: <strong>{rows.length}</strong>
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
            <input
              type="text"
              placeholder="Search consumer / name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <button type="button" className="secondary-btn" onClick={loadChecks}>
              Filter
            </button>
            <button type="button" className="primary-btn" onClick={handleExportCsv} disabled={!rows.length}>
              ↓ Export CSV
            </button>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="data-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                <th style={{ padding: "0.65rem" }}>Date</th>
                <th style={{ padding: "0.65rem" }}>Consumer Number</th>
                <th style={{ padding: "0.65rem" }}>Consumer Name</th>
                <th style={{ padding: "0.65rem" }}>Interval</th>
                <th style={{ padding: "0.65rem" }}>Tube Changed</th>
                <th style={{ padding: "0.65rem" }}>Items Changed</th>
                <th style={{ padding: "0.65rem" }}>Conducted By</th>
                <th style={{ padding: "0.65rem" }}>Next Due Date</th>
                <th style={{ padding: "0.65rem" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ padding: "1.5rem", textAlign: "center" }}>Loading safety checks...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>No Basic Safety Check records found.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "0.65rem", whiteSpace: "nowrap" }}>{r.date}</td>
                    <td style={{ padding: "0.65rem", fontWeight: 600 }}>{r.consumerNumber}</td>
                    <td style={{ padding: "0.65rem" }}>{r.consumerName}</td>
                    <td style={{ padding: "0.65rem" }}>{r.checkIntervalYears} yrs</td>
                    <td style={{ padding: "0.65rem" }}>
                      <span className={`payment-chip ${r.tubeChanged ? "paid" : "pending"}`}>
                        {r.tubeChanged ? "Yes" : "No"}
                      </span>
                    </td>
                    <td style={{ padding: "0.65rem" }}>{r.itemsChanged || "-"}</td>
                    <td style={{ padding: "0.65rem" }}>{r.conductedBy || "-"}</td>
                    <td style={{ padding: "0.65rem", whiteSpace: "nowrap" }}>{r.nextDueDate || "-"}</td>
                    <td style={{ padding: "0.65rem" }}>
                      <button
                        type="button"
                        className="secondary-btn"
                        style={{ color: "#dc2626" }}
                        onClick={() => handleDelete(r.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
