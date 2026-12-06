const express = require('express');
const path = require('path');
const db = require('./database');
const app = express();
const bcrypt = require('bcryptjs');
const { createScout } = require('./scoutsRepository.js');

function isBlank(value){
    return typeof value !== 'string' || value.trim()=== '';
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req,res)=> {
    res.json({status: 'ok'})
});

const PORT = 3000;

app.post('/api/signup', async (req, res) => {
    const { full_name, college_id, national_id, phone_number, password } = req.body || {};

    if (isBlank(full_name) || isBlank(college_id) || isBlank(national_id) || isBlank(phone_number) || isBlank(password)) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const id = await createScout({ full_name, college_id, national_id, phone_number, password: hashedPassword });
        res.status(201).json({ id });
    } catch (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {
            return res.status(409).json({ error: 'This college ID or national ID is already registered' });
        }
        console.error(err);
        res.status(500).json({ error: 'Something went wrong' });
    }
});

app.listen(PORT, ()=>{
    console.log(`Server running at http://localhost:${PORT}`);
});