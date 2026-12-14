// The store manager's desk, the second person of the shop's deletions, opened in another browser than the visitor's.
// It lists the requests that wait (server/approval/cosignDesk.ts) when it opens and on Refresh, and sends the
// manager's Approve or Refuse. An approved deletion runs on the server, and the visitor's chat shows its outcome.

import './approvals.css';

interface DeskRequest {
  id: string;
  call: { name: string; arguments: Record<string, unknown> };
  expiresAt: number;
}

const list = document.querySelector<HTMLUListElement>('#requests')!;

function requestItem(request: DeskRequest): HTMLLIElement {
  const item = document.createElement('li');
  const what = document.createElement('p');
  what.textContent = `Delete order ${String(request.call.arguments.order)}, waiting until `
    + new Date(request.expiresAt).toLocaleString();
  item.append(what);
  for (const [decision, label] of [['approve', 'Approve'], ['refuse', 'Refuse']] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      void fetch('/api/approval/desk/decide', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: request.id, decision }),
      }).then(showRequests);
    });
    item.append(button);
  }
  return item;
}

async function showRequests(): Promise<void> {
  const { requests } = await (await fetch('/api/approval/desk')).json() as { requests: DeskRequest[] };
  const empty = document.createElement('li');
  empty.textContent = 'No request waits.';
  list.replaceChildren(...(requests.length ? requests.map(requestItem) : [empty]));
}

document.querySelector('#refresh')!.addEventListener('click', () => void showRequests());
void showRequests();
