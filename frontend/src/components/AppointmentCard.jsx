const STATUS_COLORS = {
  booked: { bg: '#dbeafe', text: '#1d4ed8' },
  'checked-in': { bg: '#ccfbf1', text: '#0f766e' },
  'in-consultation': { bg: '#ffedd5', text: '#c2410c' },
  completed: { bg: '#dcfce7', text: '#15803d' },
  cancelled: { bg: '#f3f4f6', text: '#4b5563' },
};

function formatDate(dateValue) {
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const badgeStyle = STATUS_COLORS[status] || STATUS_COLORS.cancelled;

  return (
    <div className="card appointment-card">
      <div className="card-header">
        <div>
          <strong className="appt-no">{appointmentNo}</strong>
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
        </div>
        <span
          className="status-pill"
          style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.text }}
        >
          {status}
        </span>
      </div>

      <div className="card-body">
        <p>
          <strong>Doctor:</strong> {doctorName}
        </p>
        <p>
          <strong>Date:</strong> {formatDate(date)} | <strong>Slot:</strong> {timeSlot}
        </p>
        <p>
          <strong>Visit Type:</strong> {visitType} | <strong>Fee:</strong> ₹{fee}
        </p>
      </div>

      {status === 'booked' && (
        <div className="card-actions">
          <button
            type="button"
            className="btn-danger"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
