//express module 불러오기
const express = require('express');

//라우터 생성
const router = express.Router();

//라우팅 설정
router.route('/write') // /board/write으로 접속
.get((req,res)=>{
    res.render('write');
})
.post(async(req,res)=>{
    //post data 가져오기
    const{userid, title, content} = req.body;
    if(!userid || !title || !content) { //값이 있으면 false, 없으면 true 반환
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    } 

    //mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');

    //글 등록 
    try{
        let sql = `insert into board values(NULL, '${userid}', '${title}', '${content}', 0, now(), '')`; //now: 현재 시간을 불러와주는 내장함수
        let [results] = await dbConn.query(sql);
        console.log('글쓰기 성공', results);
        return res.render('write_res', {error: false});
    } catch(err){
        console.error('쿼리 실행 오류: ', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

//모듈 내보내기
module.exports = router;