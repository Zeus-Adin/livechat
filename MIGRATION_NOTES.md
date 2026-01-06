# Message System Migration Notes

## Changes Made

### 1. Message Model Structure
- **Before**: Each message was a separate document with `conversationId`, `senderType`, `content`
- **After**: Single Message document per `visitorId` with an array of messages
- **Format**: `{sender: 'operator' | 'user', msg: string, timestamp: Date}`

### 2. API Changes
- `/api/messages` POST now requires `visitorId` and `message` (string)
- `/api/conversations/:id/messages` GET returns messages from the array
- Messages are stored/retrieved by `visitorId`, not `conversationId`

### 3. Socket Events
- `MESSAGE_SEND` now expects `{visitorId: string, message: string}`
- `MESSAGE_RECEIVE` returns `{id, visitorId, sender: 'operator' | 'user', msg, timestamp}`
- New events: `operator:start-chat`, `operator:end-chat`, `operator:present`

### 4. Widget Updates Needed
- Send messages with `visitorId` instead of `conversationId`
- Handle new message format `{sender, msg, timestamp}`
- Display: operator messages on LEFT for user, user messages on RIGHT for user
- Listen for `operator:present` events

### 5. Dashboard Updates
- "Start Chat" button sets `operatorPresent = true`
- "End Chat" button clears messages array and sets status to 'closed'
- Messages display: operator messages on RIGHT, user messages on LEFT

## Next Steps

1. Update widget `handleSendMessage` to use `visitorId` and send string message
2. Update widget `handleReceiveMessage` to handle new format
3. Update widget UI to display messages correctly (operator left, user right)
4. Add operator presence indicator in widget
5. Test end-to-end flow

