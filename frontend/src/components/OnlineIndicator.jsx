const OnlineIndicator = ({ className = "" }) => (
  <span
    className={`absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-base-300 bg-success ${className}`}
    role="img"
    aria-label="Active now"
    title="Active now"
  />
);

export default OnlineIndicator;