//express module 불러오기
const express = require('express');

//라우터 생성
const router = express.Router();

//로그인 확인 - /board 아래 모든 화면에 걸린다
router.use((req, res, next)=>{
    if(!req.session.userid) { //세션에 로그인 정보가 없으면
        return res.redirect('/users/login'); //로그인 화면으로 보낸다
    }
    res.locals.name = req.session.name; //화면 상단에 사용자 이름 표
    next();
});

//라우팅 설정
router.route('/write') // /board/write으로 접속
.get((req,res)=>{
    res.render('write', {userid: req.session.userid});
})
.post(async(req,res)=>{
    //post data 가져오기
    const userid = req.session.userid;
    const{title, content} = req.body;
    if(!title || !content) { //값이 있으면 false, 없으면 true 반환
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
    if (!Number.isInteger(page) || page < 0) page = 0; //let page = req.params.page || 0;

    //db 연결
    let dbConn = require('../db/dbConnect');
    
    //전체 글의 수 확인
    let totalCount = 0;
    let pageCount = 5; //한 페이지당 보여줄 글 수
    let totalPage = 0; //전체 페이지 수
    let offset = 0; //해당 페이지의 첫번째 글의 위치 
    try{
        let sql = 'select count(*) as cnt from board'; //전체 레코드 수 조회
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        //if (totalPage > 0 && page >= totalPage) page = totalPage - 1;
        if(page < 0) page = 0;
        if(totalPage > 0 && page >= totalPage) page = totalPage -1;
        offset = page * pageCount;
    } catch (err) {
        console.error('전체 글 개수 조회 오류: ', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    //해당 페이지의 글 목록 조회
    try{
        //let sql = `select * from board order by idx desc limit ${offset}, ${pageCount}`;
        let sql = `select idx, userid, title, reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    } catch (err) {
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
}); //리스트 페이지는 get뿐이므로 post는 구현 안 함

//글 보기
router.route('/view/:idx')
.get(async (req,res)=>{
    //글번호 파라키터 받기
    let idx = req.params.idx;

    //어느 쪽 목록에서 왔는지 받기 (글목록으로 돌아갈 때 쓴다)
    let page = Number.parseInt(req.query.page, 10);
    if (!Number.isInteger(page) || page < 0) page = 0;

    //db 연결
    let dbConn = require('../db/dbConnect');

    function nl2br(str){
        if(typeof str != 'string') return str;
        return str.replace(/\n/g, '<br>');
    }

    try{
        //조회수 1 올리기
        let hitSql = `update board set hit = hit + 1 where idx = ${idx} and userid != '${req.session.userid}'`;
        await dbConn.query(hitSql);

        //해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
        
        //개행 처리
        rows[0].content = nl2br(rows[0].content);

        //댓글 불러오기
        let commentSql = `select * from comment where board_idx = ${idx} order by idx asc`;
        let [comments] = await dbConn.query(commentSql);

        return res.render('view', {row: rows[0], page: page, userid: req.session.userid, comments: comments});
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        res.status(400).send('글 조회 오류;')
    }
});

//글 수정
router.route('/edit/:idx') //form만 받음
.get( async (req,res)=>{
    let idx = req.params.idx;

    //db 연결
    let dbConn = require('../db/dbConnect');

    try{
        //해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');

        //글 작성자만 수정 가능
        if (rows[0].userid != req.session.userid) {
            return res.status(403).send('글 작성자만 수정 가능합니다.');
        }

        return res.render('edit', {row: rows[0]});
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        res.status(400).send('글 조회 오류;')
    }
})
.post(async (req,res)=>{ //실제 수정 작업 진행
    let idx = req.params.idx;

    //post data 가져오기
    let {title, content} = req.body; //글쓴이는 폼이 아닌 세션에서 가져옴
    if (!title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    //db 연결
    let dbConn = require('../db/dbConnect');

    //글 작성자만 수정 가능
    try {
        let sql = `select userid from board where idx = ${idx}`;
        let [check] = await dbConn.query(sql);
        if (check.length == 0) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        if (check[0].userid != req.session.userid) {
            return res.status(403).send('글 작성자만 수정 가능합니다.');
        }
    }catch (err) {
        console.error('작성자 확인 오류', err);
        return res.render('edit_res', {error: true});
    }

    try{
        //글 수정 쿼리
        let sql = `update board set title='${title}', content='${content}' where idx = ${idx}`;
        let [results] = await dbConn.query(sql);
        return res.render('edit_res', {error: false});
    } catch(err) {
        console.error('update 쿼리 오류:', err);
        return res.render('edit_res', {error: true});
    }
});

//댓글 작성
router.route('/comment/:idx')
.post(async (req, res)=>{
    let idx = req.params.idx; //게시글 번호 
    let page = Number.parseInt(req.body.page, 10);
    if (!Number.isInteger(page) || page < 0) page = 0;

    //세션에서 댓글 작성자 가져옴
    let userid = req.session.userid;
    let {content} = req.body;
    if (!content) {
        return res.status(400).send('댓글 내용이 입력되지 않았습니다.');
    }

    //db 연결
    let dbConn = require('../db/dbConnect');

    try {
        let sql = `insert into comment values(NULL, ${idx}, '${userid}', '${content}', now())`;
        await dbConn.query(sql);
        return res.redirect(`/board/view/${idx}?page=${page}`); //원래 글로 돌아가기
    } catch (err) {
        console.error('댓글 쓰기 오류:', err);
        return res.status(400).send('댓글 쓰기 오류');
    }
});

//댓글 삭제
router.route('/comment/del/:commentidx')
.post(async (req, res)=>{
    let commentidx = req.params.commentidx; //댓글 번호 
    let page = Number.parseInt(req.body.page, 10);
    if (!Number.isInteger(page) || page < 0) page = 0;

    //db 연결
    let dbConn = require('../db/dbConnect');

    try { //댓글 작성자만 삭제 가능
        let commentsql = `select board_idx, userid from comment where idx = ${commentidx}`;
        let [check] = await dbConn.query(commentsql);
        if (check.length == 0) return res.status(400).send('댓글이 존재하지 않습니다.');
        if (check[0].userid != req.session.userid) {
          
            return res.status(403).send('댓글 작성자만 삭제 가능합니다.');
        }
        let sql = `delete from comment where idx = ${commentidx}`;
        await dbConn.query(sql);
        return res.redirect(`/board/view/${check[0].board_idx}?page=${page}`); //원래 글로 돌아가기
    } catch(err) {
        console.error('댓글 삭제 오류:', err);
        return res.status(400).send('댓글 삭제 오류');
    }
});

//글 삭제
router.route('/del/:idx')
.get(async (req, res)=>{ //글 삭제 확인 page
    let idx = req.params.idx;

    //db 연결
    let dbConn = require('../db/dbConnect');

    //글 작성자만 삭제할 수 있다
    try{
        let sql = `select userid from board where idx = ${idx}`;
        let [check] = await dbConn.query(sql);
        if (check.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
        if (check[0].userid != req.session.userid) {
            return res.status(403).send('글 작성자만 삭제 가능합니다.');
        }
    } catch(err) {
        console.error('작성자 확인 오류:', err);
        return res.render('del_res', {error: true});
    }
    return res.render('del', {idx: idx});
})
.post(async (req, res)=>{ //실제 글 삭제 처리
    let idx = req.params.idx;

    // db 연결
    let dbConn = require('../db/dbConnect');

    //글 작성자만 삭제 가능
    try {
        let sql = `select userid from board where idx = ${idx}`;
        let [check] = await dbConn.query(sql);
        if (check.length == 0) {
            return res.status(400).send('글이 존재하지 않습니다.');        }
        if (check[0].userid != req.session.userid) {
            return res.status(403).send('글 작성자만 삭제 가능합니다.')
        }
    } catch (err) {
        console.error('작성자 확인 오류:', err);
            return res.render('del_res', {error: true});
    }

    
    try{
        let sql = `delete from board where idx = ${idx}`;
        let [results] = await dbConn.query(sql)
        return res.render('del_res', {error: false})
    } catch(err) {
        console.error('delet 쿼리 오류', err);
        return res.render('del_res', {error: true});
    }
});

//로그아웃 라우팅
router.route('/logout')
.get((req, res)=>{
    req.session.destroy((err)=>{ //로그아웃됨 (로그인 정보 지움)
        if (err) {
            console.error('로그아웃 오류:', err);
            return res.status(400).send('로그아웃 오류');
        }
        return res.redirect('/'); //로그아웃-> 첫 화면으로 이동
    });
});

//모듈 내보내기
module.exports = router;