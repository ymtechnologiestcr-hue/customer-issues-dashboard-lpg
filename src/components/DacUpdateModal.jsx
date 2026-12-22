import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { fetchIocOtpDetails } from "../services/complaintsApi";

const formatPaymentMethod = (method) => {
  const normalized = String(method || "").trim().toUpperCase();
  if (normalized === "CASH") return "Cash";
  if (normalized === "UPI") return "UPI";
  if (normalized === "ONLINE") return "Online";
  if (normalized === "CREDIT") return "Credit";
  if (normalized === "PART_PAYMENT") return "Part Payment";
  return "";
};

export default function DacUpdateModal({
  target,
  updating,
  onCancel,
  onConfirm,
}) {
  const targetId = target?.id ?? null;
  const [fetchedRecord, setFetchedRecord] = useState({ id: null, data: null });
  const [resolvedId, setResolvedId] = useState(null);
  const [qrState, setQrState] = useState({ code: "", dataUrl: "", error: "" });

  useEffect(() => {
    if (!targetId) return undefined;

    let cancelled = false;

    fetchIocOtpDetails(targetId)
      .then((fresh) => {
        if (!cancelled && fresh) {
          setFetchedRecord({ id: targetId, data: fresh });
        }
      })
      .catch(() => {
        // Keep existing row data if refresh fails
      })
      .finally(() => {
        if (!cancelled) {
          setResolvedId(targetId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [targetId]);

  const details =
    targetId && fetchedRecord.id === targetId
      ? { ...target, ...fetchedRecord.data }
      : target;
  const detailsLoading = Boolean(targetId && resolvedId !== targetId);
  const bookingNumber = String(details?.booking_number || "").trim();

  useEffect(() => {
    if (!bookingNumber) return undefined;

    let cancelled = false;
    QRCode.toDataURL(bookingNumber, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#111111",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ code: bookingNumber, dataUrl: url, error: "" });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrState({
            code: bookingNumber,
            dataUrl: "",
            error: "Could not generate QR code.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bookingNumber]);

  const qrDataUrl =
    bookingNumber && qrState.code === bookingNumber ? qrState.dataUrl : "";
  const qrError =
    bookingNumber && qrState.code === bookingNumber ? qrState.error : "";

  useEffect(() => {
    if (!target) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !updating) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [target, updating, onCancel]);

  if (!target) return null;

  const isDirect =
    String(details?.settlement || "").trim().toLowerCase() === "direct";
  const paymentLabel = formatPaymentMethod(details?.payment_method);

  return (
    <div
      className="modal-backdrop dac-modal-backdrop"
      role="presentation"
      onMouseDown={() => {
        if (!updating) onCancel();
      }}
    >
      <section
        className="dac-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dac-update-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Orange Header */}
        <header className="dac-modal-header">
          <div className="dac-modal-header-title">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <h2 id="dac-update-modal-title">DAC Update</h2>
          </div>

          <button
            type="button"
            className="dac-modal-close"
            disabled={updating}
            onClick={onCancel}
            aria-label="Close DAC Update dialog"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>

        <div className="dac-modal-body">
          <p className="dac-modal-intro">
            Are you sure you want to update the DAC details for the following customer?
          </p>

          <div className="dac-modal-grid">
            {/* Left Column: Customer Details + Collection Mode */}
            <div className="dac-details-card">
              <div className="dac-card-strip">Customer Details</div>

              <div className="dac-details-rows">
                <div className="dac-detail-row">
                  <span className="dac-row-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2.25c-4.2 0-7.5 2.02-7.5 4.5v1a.75.75 0 0 0 .75.75h13.5a.75.75 0 0 0 .75-.75v-1c0-2.48-3.3-4.5-7.5-4.5Z" />
                    </svg>
                  </span>
                  <span className="dac-row-label">Customer Name</span>
                  <span className="dac-row-colon">:</span>
                  <strong className="dac-row-value">{details?.customer_name || "-"}</strong>
                </div>

                <div className="dac-detail-row">
                  <span className="dac-row-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.36 11.36 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.36 11.36 0 0 0 .57 3.57 1 1 0 0 1-.25 1.02Z" />
                    </svg>
                  </span>
                  <span className="dac-row-label">Phone Number</span>
                  <span className="dac-row-colon">:</span>
                  <strong className="dac-row-value">{details?.customer_phone || "-"}</strong>
                </div>

                <div className="dac-detail-row">
                  <span className="dac-row-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12.5 2.1c.2 2.4-1.3 4.2-2.6 5.8C8.4 9.7 7 11.4 7 14a5 5 0 0 0 10 0c0-2.6-1.4-4.7-2.8-6.4-.2 1.1-.9 2-1.8 2.4.7-2.6.6-5.5.1-7.9Zm-.5 16.4a2.5 2.5 0 0 1-2.5-2.5c0-1.1.7-2 1.6-2.9.6-.6 1.1-1.2 1.4-1.8.8 1 2 2.4 2 4.7a2.5 2.5 0 0 1-2.5 2.5Z" />
                    </svg>
                  </span>
                  <span className="dac-row-label">Consumer Number</span>
                  <span className="dac-row-colon">:</span>
                  <strong className="dac-row-value">{details?.consumer_number || "-"}</strong>
                </div>

                <div className="dac-detail-row">
                  <span className="dac-row-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm12 8H5v9h14v-9ZM7 12h4v4H7v-4Z" />
                    </svg>
                  </span>
                  <span className="dac-row-label">Booking Number</span>
                  <span className="dac-row-colon">:</span>
                  <strong
                    className={`dac-row-value ${
                      !bookingNumber && !detailsLoading ? "dac-value-missing" : ""
                    }`}
                  >
                    {bookingNumber
                      ? bookingNumber
                      : detailsLoading
                      ? "Looking up..."
                      : "Not Mapped"}
                  </strong>
                </div>
              </div>

              <div className="dac-card-strip dac-card-strip-sub">
                Delivery Agent Collection Mode
              </div>

              <div className="dac-collection-grid">
                <div
                  className={`dac-collection-option direct ${
                    isDirect ? "is-active" : "is-inactive"
                  }`}
                >
                  <span className="dac-mode-icon direct" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="6" width="20" height="12" rx="2" />
                      <circle cx="12" cy="12" r="2.5" />
                      <path d="M6 12h.01M18 12h.01" />
                    </svg>
                  </span>
                  <div className="dac-mode-text">
                    <strong>Direct Payment</strong>
                    <span>
                      ({isDirect && paymentLabel ? paymentLabel : "Online / Company UPI"})
                    </span>
                  </div>
                </div>

                <div
                  className={`dac-collection-option indirect ${
                    !isDirect ? "is-active" : "is-inactive"
                  }`}
                >
                  <span className="dac-mode-icon indirect" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="5" width="20" height="14" rx="2" />
                      <path d="M2 10h20" />
                    </svg>
                  </span>
                  <div className="dac-mode-text">
                    <strong>Indirect Payment</strong>
                    <span>
                      ({!isDirect && paymentLabel ? paymentLabel : "Cash / Driver UPI"})
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: QR Code Card */}
            <div className="dac-qr-card">
              <div className="dac-qr-banner">DAC Tax Invoice QR Code</div>

              <div className="dac-qr-box">
                {bookingNumber ? (
                  qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`DAC Tax Invoice QR code for booking ${bookingNumber}`}
                      className="dac-qr-image"
                    />
                  ) : qrError ? (
                    <div className="dac-qr-placeholder">
                      <strong>QR unavailable</strong>
                      <span>{qrError}</span>
                    </div>
                  ) : (
                    <div className="dac-qr-placeholder">
                      <span>Generating QR...</span>
                    </div>
                  )
                ) : detailsLoading ? (
                  <div className="dac-qr-placeholder">
                    <span>Looking up booking...</span>
                  </div>
                ) : (
                  <div className="dac-qr-placeholder">
                    <svg
                      width="38"
                      height="38"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#b5a89e"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3M14 20h3" />
                    </svg>
                    <strong>No Booking Mapped</strong>
                    <span>
                      Upload Pending Booking Excel to map Consumer #{details?.consumer_number || "-"}
                    </span>
                  </div>
                )}
              </div>

              <div className="dac-qr-caption">
                {bookingNumber ? (
                  <>
                    Booking No: <span>{bookingNumber}</span>
                  </>
                ) : (
                  "Booking No: Not Available"
                )}
              </div>
            </div>
          </div>

          <div className="dac-verify-banner">
            <span className="dac-verify-icon" aria-hidden="true">
              i
            </span>
            <span>Please verify the customer details before confirming.</span>
          </div>

          <div className="dac-modal-actions">
            <button
              type="button"
              className="secondary-btn dac-cancel-btn"
              disabled={updating}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="dac-confirm-btn"
              disabled={updating}
              onClick={onConfirm}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m20 6-11 11-5-5" />
              </svg>
              <span>{updating ? "Updating..." : "Confirm Update"}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
