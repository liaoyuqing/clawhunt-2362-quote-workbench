import { QuoteWorkbenchPage } from './pages/QuoteWorkbenchPage';
import { MOCK_PROJECT_ID } from './mocks/fixtures';

const ROUTE = /^\/workbench\/ip\/projects\/([^/]+)\/quotes\/?$/;

export function parseProjectId(pathname: string): string | null {
  const match = ROUTE.exec(pathname);
  return match ? decodeURIComponent(match[1]) : null;
}

export function App() {
  const projectId = parseProjectId(window.location.pathname);
  if (!projectId) {
    return (
      <div className="page page--center" data-testid="route-not-found">
        <h1>路由不匹配</h1>
        <p>
          本页地址形如 /workbench/ip/projects/&lt;项目 id&gt;/quotes。演示项目：
          <a href={`/workbench/ip/projects/${MOCK_PROJECT_ID}/quotes`}>
            {' '}/workbench/ip/projects/{MOCK_PROJECT_ID}/quotes
          </a>
        </p>
      </div>
    );
  }
  return <QuoteWorkbenchPage projectId={projectId} />;
}
