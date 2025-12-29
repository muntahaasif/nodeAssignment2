
const express = require('express');
const fs = require('fs');
const path = require('path');
const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());

const DATA_FILE = path.join(__dirname, 'profiles.json');


function readData() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.error('Read error:', err);
    return [];
  }
}

function writeData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Write error:', err);
  }
}


const createSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  age: Joi.number().integer().min(1).max(120).optional(),
  gender: Joi.string().valid('male', 'female', 'other').optional(),
  bio: Joi.string().max(500).optional().allow(''),
  skills: Joi.array().items(Joi.string()).optional(),
  social: Joi.object({
    linkedin: Joi.string().uri().optional().allow(''),
    github: Joi.string().uri().optional().allow(''),
    twitter: Joi.string().uri().optional().allow('')
  }).optional()
});

const updateSchema = createSchema.fork(['name','email'], field => field.optional());

// Routes

app.get('/', (req, res) => res.send('Profile Builder API is running'));

// Create
app.post('/api/profiles', (req, res) => {
  const { error } = createSchema.validate(req.body, { abortEarly: false, allowUnknown: false });
  if (error) return res.status(400).json({ errors: error.details.map(d => d.message) });

  const profiles = readData();
  
  if (profiles.some(p => p.email.toLowerCase() === req.body.email.toLowerCase())) {
    return res.status(400).json({ message: 'Email already exists' });
  }

 const newProfile = {
  id: uuidv4(),
  ...req.body
};


  profiles.push(newProfile);
  writeData(profiles);
  res.status(201).json(newProfile);
});


app.get('/api/profiles', (req, res) => {
  const profiles = readData();
  res.json(profiles);
});


app.get('/api/profiles/:id', (req, res) => {
  const profiles = readData();
  const p = profiles.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ message: 'Profile not found' });
  res.json(p);
});


app.put('/api/profiles/:id', (req, res) => {
  const { error } = createSchema.validate(req.body, { abortEarly: false, allowUnknown: false });
  if (error) return res.status(400).json({ errors: error.details.map(d => d.message) });

  const profiles = readData();
  const idx = profiles.findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Profile not found' });

  
  if (profiles.some((p, i) => i !== idx && p.email.toLowerCase() === req.body.email.toLowerCase())) {
    return res.status(400).json({ message: 'Email already exists' });
  }

  const updated = {
    id: profiles[idx].id,
    ...req.body,
    createdAt: profiles[idx].createdAt,
    updatedAt: new Date().toISOString()
  };
  profiles[idx] = updated;
  writeData(profiles);
  res.json(updated);
});


app.patch('/api/profiles/:id', (req, res) => {
  const { error } = updateSchema.validate(req.body, { abortEarly: false, allowUnknown: false });
  if (error) return res.status(400).json({ errors: error.details.map(d => d.message) });

  const profiles = readData();
  const idx = profiles.findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Profile not found' });

  
  if (req.body.email && profiles.some((p, i) => i !== idx && p.email.toLowerCase() === req.body.email.toLowerCase())) {
    return res.status(400).json({ message: 'Email already exists' });
  }

  const updated = {
    ...profiles[idx],
    ...req.body,
    updatedAt: new Date().toISOString()
  };
  profiles[idx] = updated;
  writeData(profiles);
  res.json(updated);
});


app.delete('/api/profiles/:id', (req, res) => {
  const profiles = readData();
  const idx = profiles.findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Profile not found' });
  const deleted = profiles.splice(idx, 1)[0];
  writeData(profiles);
  res.json({ message: 'Deleted', profile: deleted });
});


app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Server error' });
});

// Start
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
