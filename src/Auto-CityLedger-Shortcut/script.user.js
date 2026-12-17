// ==UserScript==
// @name         Auto CityLedger Shortcut
// @version      1.2.2
// @updateDate   2026-12-17
// @description  자동 후불 기능 실행을 위한 스크립트와 단축키를 추가합니다.
// @author       Soobin Choi
// @match        *://pms.sanhait.com/*
// @updateURL    https://blackrussians.github.io/wings-helper/Auto-CityLedger-Shortcut/script.user.js
// @downloadURL  https://blackrussians.github.io/wings-helper/Auto-CityLedger-Shortcut/script.user.js
// @grant        none
// ==/UserScript==

(function() {
  'use strict';
  
    // 대기시간 함수
    function sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms))
    }

    // 향상된 클릭이벤트 함수
    function realClick(el) {
      ["pointerdown", "pointerup", "mousedown", "mouseup", "click"].forEach(
        (type) => {
          el.dispatchEvent(
            new MouseEvent(type, {
              bubbles: true,
              cancelable: true,
              view: window,
            }),
          )
        },
      )
    }

    function getBalances(innerDoc) {
      return innerDoc.querySelectorAll(
        "#FD02_0200_V03_gridGuestList > div.k-grid-content > table > tbody > tr > td:nth-child(4) > div"
      )
    }
    
    function checkIframeExist() {
      const iframe = document.querySelector('iframe[src*="fd05_0900X_V03.do"]');
      if (!iframe) return null;
      const innerDoc = iframe.contentDocument;
      const btnCityLedger = innerDoc.querySelector("#FD02_0200_V03_payment_btnCityLedger")
      if (!btnCityLedger) return null;
      return iframe;
    }

    async function autoCityLedger() {
    	const timeStart = performance.now()
      const iframe = document.querySelector('iframe[src*="fd05_0900X_V03.do"]')  // [퇴실 예정 목록-퇴실] iframe 찾기
      
      const innerDoc = iframe.contentDocument  // iframe내 document
      let balances = getBalances(innerDoc)
      
      const balanceLen = Array.from(balances).filter(bal => bal.innerText !== "0").length  // 후불 개수
      let count = 0  // 후불 처리완료 수

      while (count != balanceLen) {
        balances = getBalances(innerDoc)  // 잔액 변경된 후 balances data 갱신
        for (const bal of balances) {
          // 후불 잔액 0이 아닌 값 찾기
          if (bal.innerText != "0") {
            realClick(bal);  // 각 후불 잔액 클릭
            await sleep(200);
            
            realClick(
              innerDoc.querySelector("#FD02_0200_V03_payment_btnCityLedger"),
            ); // 대외후불 클릭
            await sleep(500);
            
            realClick(innerDoc.querySelector("#FD02_0107_ok_btn"));  // 대외후불 확인
            await sleep(500);
            
            count += 1;  // 후불 처리완료 증감
            break;
          }
        }
      }
      realClick(
        innerDoc.querySelector(
          "#FD02_0200_content_master_div > div > div > #comm_btn_close",
        ),
      )  // 퇴실 창닫기
      const timeEnd = performance.now()
      const time = (timeEnd - timeStart) / 1000
			Swal.fire({
      title: "결과",
      html: `
      <b>후불 ${balanceLen}개 처리완료!</b></br></br><font size='2rem'>처리 시간: ${time.toFixed(2)}초</font>`,
      confirmButtonText: '확인',
			confirmButtonColor: "#736252",
      icon: "info"
    	})
    }

    async function main() {
      // Sweetalert2 라이브러리 import
      if (!window.Swal) {
        const script = document.createElement("script")
        script.src = "https://cdn.jsdelivr.net/npm/sweetalert2@11"
        script.async = true
        document.head.appendChild(script)
        await sleep(100)
      }

      Swal.fire({
        title: "경고",
        html: `
          <font color='red'; size='5rem';><b>일마감 이후 후불을</br>자동으로 처리합니다.</font></b></br></br>
          <font size='5rem'><b>반드시 <font color='red'>후불 잔액</font>만</br>남은 상태로 진행해야 합니다.</br></br>
          먼저 <font color='blue'>빌이체, 카드, 현금 및 이체</font></br>내역을 모두 <font color='red'>확인</font> 하셨습니까?</font></br></br>
          <font color='red'>한번 실행되면 다시 되돌릴 수 없습니다.</b></font>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#736252",
        confirmButtonText: "확인",
        cancelButtonText: "취소"
      }).then((result) => {
        if (result.isConfirmed) {
          const Toast = Swal.mixin({
            toast: true,
            position: 'center',
            showConfirmButton: false,
            timer: 3000,
            timerProgressBar: true,
            didOpen: (toast) => {
              toast.addEventListener('mouseenter', Swal.stopTimer)
              toast.addEventListener('mouseleave', Swal.resumeTimer)
            }
          })
					
					if (!checkIframeExist()) {
						Swal.fire({
            title: "위치 오류",
	          html: `
	          <b>자동 후불 처리는 <font color='red'>퇴실 예정 목록-퇴실</font></br>위치에서만 실행 가능합니다.
	          </b>`,
	          confirmButtonText: '확인',
	    			confirmButtonColor: "#736252",
            icon: "error"
          })
						return
					}
          Toast.fire({
            icon: 'success',
            title: '자동 후불처리 실행중..\n완료되면 자동으로 닫힙니다.'
          })
          autoCityLedger()  // 자동 후불 시작
        } else if (result.dismiss) {
          Swal.fire({
            title: "취소",
	          text: "취소 처리 되었습니다.",
	          confirmButtonText: '확인',
	    			confirmButtonColor: "#736252",
            icon: "error"
          })
        } 
      })
    }
    
    function getAllDocuments(root = document) {
      let docs = [root];
      try {
        root.querySelectorAll('iframe, frame').forEach(iframe => {
          try {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc) docs = docs.concat(getAllDocuments(iframeDoc));
          } catch (e) {}
        });
      } catch (e) {}
      return docs;
    }

    // 키보드 단축키 감지 및 이벤트 연결 함수
    function handleKeyDown(e) {
      // 단축키 설정: Ctrl + Shift + E
      if (e.ctrlKey && e.shiftKey && (e.key === 'E')) {
        e.preventDefault();
        main();
      }
    }

    // 버튼 생성 및 단축키 리스너 주입 함수
    function updateSystemElements() {
      getAllDocuments().forEach(doc => {
          // 단축키 리스너 등록 (중복 등록 방지 속성 활용)
          if (!doc.dataset?.shortcutRegistered) {
              doc.addEventListener('keydown', handleKeyDown);
              if (!doc.dataset) doc.dataset = {};
              doc.dataset.shortcutRegistered = "true";
          }
      });
    }

    // setInterval을 이용해 0.5초마다 주기적으로 검사 및 리스너/버튼 주입
    setInterval(updateSystemElements, 500);
})();
