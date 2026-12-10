import { createApp } from './app';

const { app, config } = createApp();
app.listen(config.port, () => {
  console.log(`[CampusAssist API] listening on http://localhost:${config.port}`);
  console.log(`[CampusAssist API] ServiceNow mode: ${config.serviceNow.instanceUrl ? 'Connected' : 'Local Demo Mode'}`);
});
