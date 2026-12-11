import "../../styles/ShowSuccess.css";
import { useEffect } from "react";

const ShowSuccess = ({ message = "", whatSucceeded = "", onClose }) => {
    const successText = whatSucceeded || message;

    useEffect(() => {
        const timer = setTimeout(() => {
            onClose?.();
        }, 1500);

        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className="success-overlay" role="status" aria-live="polite">
            <div className="success-modal">
                <div className="success-icon">
                    ✓
                </div>

                <h2>Success</h2>

                <p>{successText}</p>

                <button type="button" className="submit-btn" onClick={onClose}>
                    Close
                </button>
            </div>
        </div>
    );
};

export default ShowSuccess;