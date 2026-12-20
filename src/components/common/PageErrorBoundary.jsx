import { Component } from 'react';

// 화면 코드를 받지 못했거나 화면 그리기에 실패했을 때 흰 화면 대신 보여주는 안내.
class PageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="entry-shell">
        <main className="entry-card" aria-labelledby="page-error-title">
          <div className="entry-header">
            <h1 id="page-error-title">화면을 불러오지 못했어요</h1>
            <p>인터넷 연결을 확인하고 다시 시도해 주세요.<br />기록한 내용은 그대로 있어요.</p>
          </div>
          <button className="button-primary entry-submit" type="button" onClick={() => window.location.reload()}>다시 시도</button>
        </main>
      </div>
    );
  }
}

export default PageErrorBoundary;
