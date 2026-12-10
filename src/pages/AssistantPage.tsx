import ChatPanel from '../features/triage/ChatPanel';

export default function AssistantPage() {
  return (
    <div className="page">
      <h1>How can we help?</h1>
      <p className="lead">Describe your issue in your own words. The assistant detects the category and priority and routes it to the right department.</p>
      <ChatPanel />
    </div>
  );
}
