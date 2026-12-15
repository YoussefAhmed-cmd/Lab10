const express = require('express');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');
const app = express();
app.use(express.json());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/', (req, res) => res.redirect('/api-docs/'));

// Lab 10: health check used by the test and by Railway.
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Hide MongoDB's internal _id so responses only contain our numeric id.
const schemaOptions = {
    versionKey: false,
    toJSON: { transform: (doc, ret) => { delete ret._id; } }
};
const Post = mongoose.model('Post', new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true },
    content: { type: String, required: true }
}, schemaOptions));
const Comment = mongoose.model('Comment', new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    postId: { type: Number, required: true, index: true },
    content: { type: String, required: true }
}, schemaOptions));
// Stores the last id used for posts and comments: { _id: 'posts', value: 3 }
const Counter = mongoose.model('Counter', new mongoose.Schema({
    _id: String,
    value: Number
}, { versionKey: false }));

async function nextId(name) {
    const counter = await Counter.findOneAndUpdate(
        { _id: name },
        { $inc: { value: 1 } },
        { upsert: true, returnDocument: 'after' }
    );
    return counter.value;
}

// Express 4 does not catch errors from async handlers, so pass them to next().
const asyncHandler = handler => (req, res, next) => handler(req, res, next).catch(next);

function validText(value) {
    return typeof value === 'string' && value.trim().length > 0;
}
async function findPost(req) {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return null;
    return Post.findOne({ id });
}

app.get('/posts', asyncHandler(async (req, res) => {
    res.json(await Post.find().sort({ id: 1 }));
}));

// Based on the POST example on page 29 of Lab 8.
app.post('/posts', asyncHandler(async (req, res) => {
    const { title, content } = req.body || {};
    if (!validText(title) || !validText(content)) {
        return res.status(400).json({ error: 'Title and content are required' });
    }
    const post = new Post({ id: await nextId('posts'), title, content });
    console.log(`Adding this new post ${JSON.stringify(post)}`);
    await post.save();
    res.status(201).end();
}));

app.get('/posts/:id', asyncHandler(async (req, res) => {
    const post = await findPost(req);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
}));

app.put('/posts/:id', asyncHandler(async (req, res) => {
    const post = await findPost(req);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    const { title, content } = req.body || {};
    if (!validText(title) || !validText(content)) {
        return res.status(400).json({ error: 'Title and content are required' });
    }
    post.title = title;
    post.content = content;
    await post.save();
    res.json(post);
}));

app.delete('/posts/:id', asyncHandler(async (req, res) => {
    const post = await findPost(req);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    await post.deleteOne();
    // Remove comments belonging to the deleted post.
    await Comment.deleteMany({ postId: post.id });
    res.status(204).end();
}));

app.get('/posts/:id/comments', asyncHandler(async (req, res) => {
    const post = await findPost(req);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(await Comment.find({ postId: post.id }).sort({ id: 1 }));
}));

app.post('/posts/:id/comments', asyncHandler(async (req, res) => {
    const post = await findPost(req);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    const { content } = req.body || {};
    if (!validText(content)) {
        return res.status(400).json({ error: 'Comment content is required' });
    }
    const comment = await Comment.create({ id: await nextId('comments'), postId: post.id, content });
    res.status(201).json(comment);
}));

app.use((req, res) => res.status(404).json({ error: 'Endpoint not found' }));
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON' });
    }
    console.error(err);
    res.status(err.status || 500).json({ error: 'Request failed' });
});

module.exports = app;
