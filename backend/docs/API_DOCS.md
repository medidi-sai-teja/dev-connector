<!-- 
# EXAMPLE

### Create user

```
POST /api/users
```

Request:

```
{
  "name": "John",
  "email": "john@example.com",
  "password": "123456"
}
```

Response:

```
201 Created
{
  "userId": "abc123"
}
```

Also document:

- status codes
- error responses
- authentication requirement


 -->

## authRouter

### Create User Account

```
POST /signup
```
<!-- ########################################### -->
### Login

```
POST /login
```
<!-- ########################################### -->
### Logout

```
POST /logout
```

<!-- ########################################### -->

## profileRouter

### View user profile

```
GET /profile/view
```
<!-- ########################################### -->
### Edit profile data

```
PATCH /profile/edit
```
<!-- ########################################### -->
### Upload profile photo

```
POST /profile/photo
```

Requires a bearer access token and `multipart/form-data` with a `profilePicture` file field. Accepted formats are JPEG, PNG, WebP, and GIF; maximum file size is 5 MB. The backend stores the image in Cloudinary and returns the updated user profile.

Configure these backend environment variables:

```
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```
<!-- ########################################### -->
### Delete user account

```
DELETE /profile/delete
```
<!-- ########################################### -->


## connectionRequestRouter

### send ConnectionRequest (send Status interested/ignored)

```
POST /feed/requests/send/:status/:toUserId 
```
<!-- ########################################### -->

<!-- 

### View sent connection requests

```
GET /user/connectionRequests/sent/view
``` -->
<!-- ########################################### -->
<!-- 

### View received connection requests

```
GET /user/connectionRequests/received/view
``` -->
<!-- ########################################### -->


### Review Requests to (accepted/rejected) received connection requests

```
POST /request/review/:status/:requestId
```
<!-- ########################################### -->


## userRouter

### View user feed
```
GET /user/feed
```
<!-- ########################################### -->

### View user connections
```
GET /user/connections
```
<!-- ########################################### -->


### View user connection requests
```
GET /user/requests/received
```
<!-- ########################################### -->

## Chat

### List chat conversations

```
GET /chat/conversations
```

Requires a bearer access token. Returns accepted connections with each thread's latest message preview and unread count, sorted by recent activity.

### Get unread message conversations

```
GET /chat/notifications
```

Requires a bearer access token. Returns unread message counts grouped by sender, with the latest message and sender profile for each conversation.

### Mark a conversation read

```
PATCH /chat/:targetUserId/read
```

Requires a bearer access token and an accepted connection. Marks incoming messages from the target user as read.

### Load recent messages

```
GET /chat/:targetUserId
```

Requires a bearer access token and an accepted connection with the target user. Returns up to the latest 100 messages in chronological order.

### Real-time events

Socket.IO connects to the backend origin using the default `/socket.io` path. Pass the access JWT in the Socket.IO `auth.token` handshake field.

- `presence:init` returns the currently active user IDs to the newly connected client.
- `presence:update` broadcasts `{ userId, isOnline }` when a user's first socket connects or last socket disconnects.
- `chat:notification` is sent to the recipient's authenticated user room when a new message is saved.
- `chat:read` is sent to the reader's authenticated user room when a conversation is marked read.
- `chat:join` with `{ targetUserId }`; acknowledge `{ ok: true }` or `{ error }`.
- `chat:typing` with `{ targetUserId, isTyping }`; relays transient typing state to the other participant in the joined room.
- `chat:send` with `{ targetUserId, text }`; text must contain 1 to 2000 characters. Acknowledge `{ ok: true, message }` or `{ error }`.
- `chat:message` broadcasts each persisted message to both participants in the conversation room.

Both participants must have an accepted connection. The server derives sender identity from the verified JWT and persists messages in MongoDB before broadcasting them.
<!-- ########################################### -->

