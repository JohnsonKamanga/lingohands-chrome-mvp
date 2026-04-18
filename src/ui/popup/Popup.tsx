import { createRoot } from 'react-dom/client';

const Popup = () => {
  return <div>LingoHands Popup</div>;
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Popup />);
}
