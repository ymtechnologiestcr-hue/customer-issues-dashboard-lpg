import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchIocPendingBookings,
  previewIocPendingBookingExcel,
  uploadIocPendingBookingExcel,
} from "../services/complaintsApi";

const EXCEL_EXTENSION_REGEX = /\.(xlsx|xls|csv)$/i;

const formatDateTime = (value) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function IocPendingBookingUpload({ onUploadSuccess }) {
  const fileInputRef = useRef(null);

  const [activeSubTab, setActiveSubTab] = useState("BOOKINGS");
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [searchTerm, setSearchTerm] = useState("");
  const [loadingList, setLoadingList] = useState(false);

  const [summary, setSummary] = useState({
    totalBookings: 0,
    pendingBookings: 0,
    deliveredBookings: 0,
    totalUploads: 0,
    uploadedToday: false,
    lastUploadAt: null,
  });
  const [bookings, setBookings] = useState([]);
  const [uploads, setUploads] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [confirmingUpload, setConfirmingUpload] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadBookingsData = useCallback(async () => {
    setLoadingList(true);
    try {
      const data = await fetchIocPendingBookings({
        status: statusFilter,
        search: searchTerm.trim(),
      });
      if (data?.summary) setSummary(data.summary);
      setBookings(Array.isArray(data?.bookings) ? data.bookings : []);
      setUploads(Array.isArray(data?.uploads) ? data.uploads : []);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message || "Failed to load IOC pending bookings."
      );
    } finally {
      setLoadingList(false);
    }
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    loadBookingsData();
  }, [loadBookingsData]);

  const resetPicker = () => {
    setSelectedFile(null);
    setPreviewData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    setErrorMsg("");
    setSuccessMsg("");
    setPreviewData(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!EXCEL_EXTENSION_REGEX.test(file.name)) {
      setSelectedFile(null);
      setErrorMsg(
        "Invalid Excel file format. Please select a valid .xlsx, .xls, or .csv file."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSelectedFile(file);
    setPreviewLoading(true);
    try {
      const preview = await previewIocPendingBookingExcel(file);
      setPreviewData(preview);
    } catch (err) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setErrorMsg(
        err?.response?.data?.message ||
          "Failed to read Excel file. Ensure it contains Book No / Order Number and Consumer No columns."
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (!selectedFile) return;

    setConfirmingUpload(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await uploadIocPendingBookingExcel(selectedFile);
      const data = res?.data || {};
      setSuccessMsg(
        `Uploaded ${data.totalRecords || 0} record(s): ${data.newBookings || 0} new booking(s), ${data.updatedBookings || 0} updated${data.alreadyDeliveredPreserved ? `, ${data.alreadyDeliveredPreserved} delivered preserved` : ""}.`
      );
      resetPicker();
      await loadBookingsData();
      if (onUploadSuccess) {
        onUploadSuccess(data);
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          "Failed to upload IOC Pending Booking Excel."
      );
    } finally {
      setConfirmingUpload(false);
    }
  };

  return (
    <section
      style={{
        background: "#fff",
        border: "1px solid #e1d9d2",
        borderRadius: "0.75rem",
        padding: "1rem 1.2rem",
        marginBottom: "1rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.8rem",
          marginBottom: "0.85rem",
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#2f2621" }}>
            IOC Pending Booking Upload
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.84rem", color: "#6c635b" }}>
            Upload the daily IOC Pending Booking Excel to map Booking / Order Numbers to Consumer Numbers for QR delivery scanning.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="primary-btn"
            style={{ background: "#ff5f1f", color: "#fff" }}
            disabled={previewLoading || confirmingUpload}
            onClick={() => fileInputRef.current?.click()}
          >
            {previewLoading ? "Validating Excel..." : "Upload Excel"}
          </button>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "0.75rem",
          marginBottom: "0.9rem",
        }}
      >
        <div style={{ background: "#fff7f1", border: "1px solid #f1dfce", borderRadius: "0.55rem", padding: "0.65rem 0.85rem" }}>
          <span style={{ fontSize: "0.74rem", color: "#7b7269", fontWeight: 700, textTransform: "uppercase" }}>
            Pending Bookings
          </span>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#d95014" }}>
            {summary.pendingBookings}
          </div>
        </div>
        <div style={{ background: "#f2fbf5", border: "1px solid #cdebd7", borderRadius: "0.55rem", padding: "0.65rem 0.85rem" }}>
          <span style={{ fontSize: "0.74rem", color: "#5e7566", fontWeight: 700, textTransform: "uppercase" }}>
            Delivered
          </span>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#1d7a42" }}>
            {summary.deliveredBookings}
          </div>
        </div>
        <div style={{ background: "#faf8f6", border: "1px solid #e8e4df", borderRadius: "0.55rem", padding: "0.65rem 0.85rem" }}>
          <span style={{ fontSize: "0.74rem", color: "#7b7269", fontWeight: 700, textTransform: "uppercase" }}>
            Total Bookings
          </span>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#2f2621" }}>
            {summary.totalBookings}
          </div>
        </div>
        <div style={{ background: "#faf8f6", border: "1px solid #e8e4df", borderRadius: "0.55rem", padding: "0.65rem 0.85rem" }}>
          <span style={{ fontSize: "0.74rem", color: "#7b7269", fontWeight: 700, textTransform: "uppercase" }}>
            Last Excel Upload
          </span>
          <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "#2f2621", marginTop: "0.2rem" }}>
            {summary.lastUploadAt ? formatDateTime(summary.lastUploadAt) : "Not uploaded yet"}
          </div>
        </div>
      </div>

      {errorMsg ? (
        <div className="msg error" style={{ marginBottom: "0.75rem" }}>
          {errorMsg}
        </div>
      ) : null}

      {successMsg ? (
        <div className="msg success" style={{ marginBottom: "0.75rem" }}>
          {successMsg}
        </div>
      ) : null}

      {/* Preview before confirming Excel upload */}
      {previewData ? (
        <div
          style={{
            background: "#fffcf9",
            border: "1px solid #f0d7c3",
            borderRadius: "0.65rem",
            padding: "0.9rem",
            marginBottom: "1rem",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "0.75rem",
            }}
          >
            <div>
              <strong style={{ color: "#2f2621" }}>
                Preview: {previewData.fileName}
              </strong>
              <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#6c635b" }}>
                Total Valid: <b>{previewData.totalRecords}</b> | New:{" "}
                <b>{previewData.newBookings}</b> | Update Pending:{" "}
                <b>{previewData.updatedBookings}</b> | Delivered Preserved:{" "}
                <b>{previewData.alreadyDeliveredPreserved}</b>
                {previewData.skippedRecords ? ` | Skipped: ${previewData.skippedRecords}` : ""}
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                className="secondary-btn"
                disabled={confirmingUpload}
                onClick={resetPicker}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-btn"
                style={{ background: "#1d7a42", color: "#fff" }}
                disabled={confirmingUpload}
                onClick={handleConfirmUpload}
              >
                {confirmingUpload ? "Importing..." : "Confirm Upload"}
              </button>
            </div>
          </div>

          {previewData.warnings?.length ? (
            <div style={{ fontSize: "0.8rem", color: "#92400e", marginBottom: "0.5rem" }}>
              {previewData.warnings.slice(0, 5).map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>
          ) : null}

          <div style={{ maxHeight: "220px", overflowY: "auto", border: "1px solid #ece6e0", borderRadius: "0.5rem" }}>
            <table className="customer-history-table" style={{ width: "100%", margin: 0 }}>
              <thead>
                <tr>
                  <th>Booking Number</th>
                  <th>Consumer Number</th>
                  <th>Customer Name</th>
                  <th>Mobile</th>
                  <th>Equipment</th>
                  <th>Qty</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(previewData.previewRows || []).map((row) => (
                  <tr key={row.bookingNumber}>
                    <td>{row.bookingNumber}</td>
                    <td>{row.consumerNumber}</td>
                    <td>{row.customerName || "-"}</td>
                    <td>{row.customerMobile || "-"}</td>
                    <td>{row.equipment || "-"}</td>
                    <td>{row.quantity}</td>
                    <td>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "999px",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          background:
                            row.action === "NEW"
                              ? "#dcfce7"
                              : row.action === "DELIVERED_LOCKED"
                              ? "#f3f4f6"
                              : "#fef3c7",
                          color:
                            row.action === "NEW"
                              ? "#166534"
                              : row.action === "DELIVERED_LOCKED"
                              ? "#4b5563"
                              : "#92400e",
                        }}
                      >
                        {row.action === "NEW"
                          ? "New"
                          : row.action === "DELIVERED_LOCKED"
                          ? "Delivered (Preserved)"
                          : "Update"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {previewData.hasMoreRows ? (
            <p style={{ margin: "0.35rem 0 0", fontSize: "0.78rem", color: "#6c635b" }}>
              Showing first {previewData.previewRows?.length} of {previewData.totalRecords} records. All {previewData.totalRecords} records will be imported on Confirm Upload.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Sub-navigation: Pending/Delivered Bookings vs Upload History */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.65rem",
          marginBottom: "0.65rem",
        }}
      >
        <div style={{ display: "flex", gap: "0.4rem" }}>
          <button
            type="button"
            className={`reports-pill-btn ${activeSubTab === "BOOKINGS" ? "active" : ""}`}
            onClick={() => setActiveSubTab("BOOKINGS")}
          >
            Booking Records ({bookings.length})
          </button>
          <button
            type="button"
            className={`reports-pill-btn ${activeSubTab === "HISTORY" ? "active" : ""}`}
            onClick={() => setActiveSubTab("HISTORY")}
          >
            Upload History ({uploads.length})
          </button>
        </div>

        {activeSubTab === "BOOKINGS" ? (
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: "0.4rem 0.65rem",
                borderRadius: "6px",
                border: "1px solid #dcd7d2",
                fontSize: "0.84rem",
              }}
            >
              <option value="PENDING">Pending Only</option>
              <option value="DELIVERED">Delivered Only</option>
              <option value="ALL">All Statuses</option>
            </select>
            <input
              type="text"
              placeholder="Search Booking # / Consumer # / Name"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                padding: "0.42rem 0.7rem",
                borderRadius: "6px",
                border: "1px solid #dcd7d2",
                fontSize: "0.84rem",
                minWidth: "220px",
              }}
            />
          </div>
        ) : null}
      </div>

      {activeSubTab === "BOOKINGS" ? (
        <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid #ece6e0", borderRadius: "0.5rem" }}>
          <table className="customer-history-table" style={{ width: "100%", margin: 0 }}>
            <thead>
              <tr>
                <th>Booking Number</th>
                <th>Consumer Number</th>
                <th>Customer Name</th>
                <th>Mobile</th>
                <th>Equipment</th>
                <th>Qty</th>
                <th>Book Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loadingList ? (
                <tr>
                  <td colSpan={8}>Loading bookings...</td>
                </tr>
              ) : !bookings.length ? (
                <tr>
                  <td colSpan={8}>
                    {summary.totalBookings === 0
                      ? "No IOC Pending Booking Excel uploaded yet."
                      : "No matching bookings found."}
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.bookingNumber}</td>
                    <td>{b.consumerNumber}</td>
                    <td>{b.customerName || "-"}</td>
                    <td>{b.customerMobile || "-"}</td>
                    <td>{b.equipment || "-"}</td>
                    <td>{b.quantity}</td>
                    <td>{b.bookDate || "-"}</td>
                    <td>
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          background: b.status === "DELIVERED" ? "#dcfce7" : "#fef3c7",
                          color: b.status === "DELIVERED" ? "#166534" : "#92400e",
                        }}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid #ece6e0", borderRadius: "0.5rem" }}>
          <table className="customer-history-table" style={{ width: "100%", margin: 0 }}>
            <thead>
              <tr>
                <th>Upload Date</th>
                <th>File Name</th>
                <th>Uploaded By</th>
                <th>Total Records</th>
                <th>New Bookings</th>
                <th>Updated Records</th>
              </tr>
            </thead>
            <tbody>
              {!uploads.length ? (
                <tr>
                  <td colSpan={6}>No Excel uploads recorded yet.</td>
                </tr>
              ) : (
                uploads.map((u) => (
                  <tr key={u.id}>
                    <td>{formatDateTime(u.uploadedAt)}</td>
                    <td>{u.fileName}</td>
                    <td>{u.uploadedByName}</td>
                    <td>{u.totalRecords}</td>
                    <td>{u.newBookings}</td>
                    <td>{u.updatedBookings}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
