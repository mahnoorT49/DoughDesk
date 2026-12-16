import { Link, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';

export default function ErrorPage() {
  const navigate = useNavigate();
  const isDark = document.documentElement.dataset.theme === 'dark';

  function handleRetry() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  }

  return (
    <div className="notfound error-page">
      <Logo color={isDark ? 'peach' : 'brown'} />
      <h1>Service temporarily unavailable</h1>
      <p>
        We are having trouble connecting to the server right now. Please try again in a moment.
      </p>
      <div className="notfound-buttons">
        <button type="button" className="btn-primary" onClick={handleRetry}>
          Try Again
        </button>
        <Link to="/" className="btn-secondary">Back to Home</Link>
      </div>
    </div>
  );
}
