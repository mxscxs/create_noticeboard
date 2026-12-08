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

//리스트 페이지
router.route('/list{/*page}') //선택적 파라미터로 page 값 받기
.get(async (req,res)=>{
    let page = Number.parseInt(req.params.page, 10);
    if (!Number.isInteger(page) || page < 0) page = 0;
    //db 연결
    let dbConn = require('../db/dbConnect');
    //전체 글의 수 확인
    let pageCount = 5; //한 페이지당 보여줄 글 수
    let totalPage = 0; //전체 페이지 수
    let offset = 0; //해당 페이지의 첫번째 글의 위치 
    try{
        let sql = 'select count(*) as cnt from board'; //전체 레코드 수 조회
        let [results] = await dbConn.query(sql);
        let totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if (totalPage > 0 && page >= totalPage) page = totalPage - 1;
        offset = page * pageCount;
    } catch (err) {
        console.error('전체 글 개수 조회 오류: ', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    //해당 페이지의 글 목록 조회
    try{
        //let sql = `select * from board order by idx desc limit ${offset}, ${pageCount}`;
        let sql = `select idx, uerid, title, reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    } catch (err) {
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
}); //리스트 페이지는 get뿐이므로 post는 구현 안 함

//모듈 내보내기
module.exports = router;