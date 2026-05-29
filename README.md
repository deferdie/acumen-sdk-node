# @acumenlogs/sdk

Official [Acumen Logs](https://www.acumenlogs.com) SDK for AI monitoring — trace LLM calls on the server and record user feedback in the browser.

## Install

```bash
npm install @acumenlogs/sdk
```

## Server (Node.js)

Set your monitor report URL:

```env
ACUMEN_LOGS_MONITOR_URL=https://app.acumenlogs.com/api/monitor/{uuid}/report
```

```javascript
import AcumenLogs from '@acumenlogs/sdk';

const traceId = await AcumenLogs.beginTrace('meal_planner', {
  session_id: sessionId,
  user_id: userId,
});

let response, error;
try {
  response = await openai.chat.completions.create({ model: 'gpt-4o', messages });
} catch (err) {
  error = err;
} finally {
  AcumenLogs.logSpan(traceId, 'draft_plan', response, error, { kind: 'llm' });
}

AcumenLogs.recordFeedback(traceId, 'accepted', { source: 'explicit' });
```

## Browser (feedback only)

```javascript
import { createAcumenLogsClient } from '@acumenlogs/sdk/browser';

const acumen = createAcumenLogsClient({
  monitorUrl: import.meta.env.VITE_ACUMEN_LOGS_MONITOR_URL,
});

acumen.trackAccept(traceId);
acumen.trackRegenerate(traceId);
```

### React

```javascript
import { useAcumenFeedback } from '@acumenlogs/sdk/browser/react';

const { accept, reject, regenerate } = useAcumenFeedback(acumen, traceId);
```

## Documentation

- [AI Monitoring Quickstart](https://www.acumenlogs.com/docs/1.0/ai-monitoring-quickstart)
- [SDK reference](https://www.acumenlogs.com/docs/1.0/ai-monitoring-sdks)

## License

MIT
