//환경변수 불러오기
require('dotenv').config();

// express 모듈 불러오기
const express = require('express');

//crypto 모듈 불러오기
const crypto = require('crypto')

//path 모듈 불러오기
const path = require('path');

//서버 생성
const app = express();

//포트 설정
const PORT = Number(process.env.PORT) || 3000;

//뷰 엔진 설정
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

//정적 파일 서비스 설정
app.use(express.static(path.join(__dirname, 'public')));
 
//바디파서
app.use(express.json()); //application/json 파싱
app.use(express.urlencoded({extended:true})); //application/x-www-form-urlencoded 파싱

//세션 설정
const session = require('express-session');
app.use(session({
    secret: crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: true,
    cookie: {
        maxAge: 1000*60*24 //유효기간: 하루
    }
}));

//root에 대한 라우팅 구현
app.get('/', (req,res) => {
    //res.status(200);
    //res.send('myWebBoard');
    if (req.session.userid) { //로그인 되어 있을 때
        return res.redirect('/board/list');} //게시판으로 이동
    return res.redirect('/users/login'); //로그인 안 되어있을 때 -> 로그인 화면으로 이동
});


//라우터 미들웨어 등록
app.use('/users', require('./routes/userRoutes'));
app.use('/board', require('./routes/boardRoutes'));

//서버 실행
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port:${PORT}`);
}); //바운딩 설정 - ip v4로만 접속이 허용되도록 