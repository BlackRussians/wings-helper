// ==UserScript==
// @name         Clean List Room Picker
// @version      1.2.3
// @updateDate   2026-12-17
// @description  청소표 작성 시 유용한 기능을 제공합니다.
// @author       Soobin Choi
// @match        *://pms.sanhait.com/*
// @updateURL    https://blackrussians.github.io/wings-helper/Clean-List-Room-Picker/script.user.js
// @downloadURL  https://blackrussians.github.io/wings-helper/Clean-List-Room-Picker/script.user.js
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  // ==========================================
  // [1] 주요 코드
  // ==========================================
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  async function sortHeader(innerDoc) {
    const coHeader = innerDoc.querySelector(
      '#IR02_0101_gridSearch > div.k-grid-header > div > table > thead > tr > th:nth-child(8)'
    );
    const roomNumHeader = innerDoc.querySelector(
      '#IR02_0101_gridSearch > div.k-grid-header > div > table > thead > tr > th:nth-child(3)'
    );

    if (coHeader) coHeader.click();
    await sleep(200)
    if (roomNumHeader) roomNumHeader.click();
    await sleep(200)
  }
  
  async function extractRoomNumber() {
	  console.clear()
	  
	  // 최상단부터 모든 iframe을 탐색해 실제 그리드(#IR02_0101_gridSearch)가 있는 문서 찾기
	  const allDocs = getAllDocuments(window.top.document);
	  const innerDoc = allDocs.find(doc => doc.querySelector('#IR02_0101_gridSearch'));
	  
	  if (!innerDoc) {
		console.error("객실사용현황 테이블을 찾을 수 없습니다.");
		return "데이터를 찾을 수 없습니다. (객실사용현황 화면이 열려있는지 확인해주세요)";
	  }
	  
	  sortHeader(innerDoc)
	  await sleep(200)
	  
	  const rows = innerDoc.querySelectorAll(
	    "#IR02_0101_gridSearch > div.k-grid-content > table > tbody > tr"
	  );
	
	  const roomFloors = {};
	  const stayRooms = [];
	  let breakfastCount = 0;
    let dueOutCount = 0;
    let stayCount = 0;
	  
	  // 기준일자 추출 및 Date 객체 생성
		const bodyText = innerDoc.body ? innerDoc.body.innerText : "";
  	const dateMatch = bodyText.match(/기준일자\s*:\s*(\d{4}-\d{2}-\d{2})/);
  	const dateStr = dateMatch[1];
  	const today = new Date(dateStr);
  	today.setHours(0, 0, 0, 0);
	
	  for (const row of rows) {
	    const roomCell = row.querySelector("td:nth-child(3)");
	    const nameCell = row.querySelector("td:nth-child(4)");
	    const dateCell = row.querySelector("td:nth-child(8)");
	    const countCell = row.querySelector("td:nth-child(9)");
			if (nameCell && nameCell.textContent.trim().includes("하우스키핑")) {
		      continue;
		  }
	    if (roomCell && dateCell) {
	      const roomNums = roomCell.textContent.split(/[\s,/\n]+/).map(num => num.trim().replace(/^0+/, "")).filter(num => num.length > 0);
	      const roomCount = countCell ? parseInt(countCell.textContent.trim(), 10) || roomNums.length : roomNums.length;
	      
	      let dateText = dateCell.textContent.trim();
	      if (!dateText) continue;
	
	      const coDate = new Date(dateText);
	      coDate.setHours(0,0,0,0);
	
	      const diffDays = (coDate - today) / (1000 * 60 * 60 * 24);
	
	      for (const roomNum of roomNums) {
	        if (diffDays === 1) {
	          const floorDigit = roomNum.charAt(0);
	          if (!roomFloors[floorDigit]) roomFloors[floorDigit] = [];
	          roomFloors[floorDigit].push(roomNum);
	        } else if (diffDays >= 2) {
	          stayRooms.push(roomNum);
	        }
      	}
      	if (diffDays === 1) {
        dueOutCount += roomCount;
      	} else if (diffDays >= 2) {
        stayCount += roomCount;
      	}
	    }
	    // 조식 신청 객실 수 계산
	    if (nameCell) {
	        const nameText = nameCell.textContent.trim();
	        // 문자열 안에 '@'가 있으면 카운트 증가
	        if (nameText.includes("@")) {
	          breakfastCount++;
	        }
	      }
	  }
	
	  // 내일 퇴실 룸 층별 문자열 생성
	  let checkoutRooms = "";
	  for (const floorDigit of Object.keys(roomFloors).sort()) {
  		checkoutRooms += roomFloors[floorDigit].join(" ") + "\n";
	  }
	  //let checkoutRoomsText = `<b>체크아웃 예정(${dueOutCount}):</b>\n` + checkoutRooms;
	  let checkoutRoomsText = `<b>체크아웃 예정(${dueOutCount}):</b> <button type="button" class="btn-copy-swal" data-copy="${checkoutRooms.trim()}">복사</button>\n` + checkoutRooms;
	
	  // 이틀 이상 퇴실 룸 문자열 생성
	  //let stayRoomsText = `<b>연박(${stayCount}):</b>\n${stayRooms.join(" ")}`;
	  let stayRoomsText = `<b>연박(${stayCount}):</b> <button type="button" class="btn-copy-swal" data-copy="${stayRooms.join(" ")}">복사</button>\n${stayRooms.join(" ")}`;
	  sortHeader(innerDoc)
	  sortHeader(innerDoc)
	
	  return `<b>조식신청: ${breakfastCount} 객실</b>\n\n${stayRoomsText}\n\n${checkoutRoomsText}`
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
	  

    const resultText = await extractRoomNumber();

	// 모달을 닫지 않고 우측 상단에 띄우는 SweetAlert2 스타일 Toast 함수
    // SweetAlert2 순정 Toast 디자인 & 애니메이션 완벽 재현 함수 (모달 유지용)
    // SweetAlert2 순정 Toast 디자인 & 애니메이션 (세로 중앙 정렬 + 하단 게이지 바 완벽 적용)
    function showCopyToast(message) {
      const existingToast = document.getElementById('custom-swal-toast-wrapper');
      if (existingToast) existingToast.remove();

      // 1. 화면 하단 가로 정중앙 고정 래퍼
      const wrapper = document.createElement('div');
      wrapper.id = 'custom-swal-toast-wrapper';
      wrapper.style.cssText = `
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000000;
        pointer-events: none;
      `;

      // 2. 토스트 본체 (세로 중앙 정렬을 위해 flex 명시)
      const toast = document.createElement('div');
      toast.className = 'swal2-popup swal2-toast swal2-icon-success swal2-show';
      toast.style.cssText = `
        position: relative;
        display: flex !important;
        align-items: center !important;
        justify-content: flex-start;
        overflow: hidden;
        width: auto;
        min-width: 250px;
        max-width: 90vw;
        padding: 12px 20px !important;
        margin: 0;
        background: #ffffff !important;
        border-radius: 6px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
        pointer-events: auto;
      `;

      toast.innerHTML = `
        <div class="swal2-icon swal2-success swal2-icon-show" style="display: flex !important; margin: 0 12px 0 0 !important; flex-shrink: 0;">
          <div class="swal2-success-circular-line-left" style="background-color: #ffffff;"></div>
          <span class="swal2-success-line-tip"></span>
          <span class="swal2-success-line-long"></span>
          <div class="swal2-success-ring"></div>
          <div class="swal2-success-fix" style="background-color: #ffffff;"></div>
          <div class="swal2-success-circular-line-right" style="background-color: #ffffff;"></div>
        </div>
        <div style="color: #545454; font-size: 15px; font-weight: 600; line-height: 1.2; white-space: nowrap; margin: 0; padding: 0;">
          ${message}
        </div>
        <div style="position: absolute; bottom: 0; left: 0; width: 100%; height: 4px; background: rgba(0, 0, 0, 0.08);">
          <div class="custom-toast-progress" style="width: 100%; height: 100%; background: #736252;"></div>
        </div>
      `;

      wrapper.appendChild(toast);
      document.body.appendChild(wrapper);

      const duration = 800; // 0.8초 유지
      const progressBar = toast.querySelector('.custom-toast-progress');

      // 3. 브라우저 렌더링 직후 게이지 바 애니메이션 시작
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (progressBar) {
            progressBar.style.transition = `width ${duration}ms linear`;
            progressBar.style.width = '0%';
          }
        });
      });

      // 4. 지속시간 종료 후 퇴장 애니메이션 실행
      setTimeout(() => {
        toast.classList.remove('swal2-show');
        toast.classList.add('swal2-hide');
        setTimeout(() => wrapper.remove(), 150);
      }, duration);
    }
    
    Swal.fire({
      title: "추출 결과",
      html: `
      <style>
	  	.swal2-container { z-index: 9999999 !important; }
		.swal2-html-container { 
            text-align: left !important; 
            white-space: pre-wrap;
            user-select: text !important;
            -webkit-user-select: text !important;
            cursor: text !important;
        }
		.swal2-html-container * {
            user-select: text !important;
            -webkit-user-select: text !important;
        }
		.btn-copy-swal {
			display: inline-flex;
			align-items: center;
			justify-content: center;
    		background-color: #736252;
    		color: #ffffff;
		    border: none;
		    border-radius: 0.25em; /* Swal 기본 버튼 둥글기 */
		    padding: 0.2em 0.6em; /* Swal 기본 버튼 여백 */
		    font-size: 0.78em;
		    font-weight: 500;
			line-height: 1.2;
			vertical-align: middle; /* 옆 글자와 높이 맞춤 */
			margin-left: 4px;       /* 제목과의 간격 */
		    cursor: pointer;
		    box-shadow: 0 0 0 3px transparent;
		    transition: background-color 0.15s ease, box-shadow 0.15s ease;
  		}
		/* 마우스를 올렸을 때 살짝 어두워지는 효과 */
		.btn-copy-swal:hover {
			background-color: #5e5043; 
		}
		/* 클릭 시 포커스 링 효과 */
		.btn-copy-swal:focus {
			outline: none;
			box-shadow: 0 0 0 3px rgba(115, 98, 82, 0.4);
		}
      </style>${resultText}
      `,
	  didOpen: (popup) => {
        const box = popup.querySelector('.swal2-html-container');
        if (box) {
          ['selectstart', 'mousedown', 'copy'].forEach(evt => box.addEventListener(evt, e => e.stopPropagation()));
        }
		// 클래스명을 .btn-copy-swal 로 일치시킴
        popup.querySelectorAll('.btn-copy-swal').forEach(btn => {
          btn.onclick = () => {
            navigator.clipboard.writeText(btn.dataset.copy).then(() => {
              showCopyToast('클립보드에 복사되었습니다!');
            });
          };
        });
      },
      confirmButtonText: '확인',
      confirmButtonColor: "#736252",
      icon: "success", 
    });
  }

  // ==========================================
  // 모든 iframe 및 Main Document 탐색 함수
  // ==========================================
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

  // ==========================================
  // [출력] 영역 상단 부모 컨테이너 왼쪽에 주입
  // ==========================================
  function injectButton() {
    getAllDocuments().forEach(doc => {
      // 1. '객실사용현황' 타이틀 탐색
      const titleElements = Array.from(doc.querySelectorAll('*')).filter(el => 
        el.children.length === 0 && el.textContent.trim().includes('객실사용현황')
      );

      if (titleElements.length === 0) return;

      titleElements.forEach(titleEl => {
        // 팝업 영역 잡기
        const popupArea = titleEl.closest('div[style*="position"], div[class*="pop"], td, body') || doc.body;

        // 팝업 내부의 '출력' 글자를 가진 최하위 노드 탐색
        const printTextNodes = Array.from(popupArea.querySelectorAll('*')).filter(el => 
          el.children.length === 0 && (el.textContent.trim() === '출력' || el.value === '출력')
        );

        printTextNodes.forEach(textEl => {
          // [출력] 텍스트를 감싸고 있는 클릭 가능 레이어 또는 셀(td/div) 탐색
          const btnWrapper = textEl.closest('td, div, button, a') || textEl;
          const btnContainer = btnWrapper.parentElement;

          // 중복 생성 방지
          if (btnContainer && !btnContainer.querySelector('.room-status-custom-btn')) {
            const newBtn = doc.createElement('button');
            newBtn.type = 'button';
            newBtn.className = 'room-status-custom-btn';
            newBtn.textContent = '객실 청소표 추출';
            
            // 버튼 스타일 (팝업 우상단 출력 버튼 왼쪽)
            newBtn.style.cssText = `
              margin-right: 6px;
              padding: 2px 8px;
              background-color: #736252 !important;
              color: #ffffff !important;
              border: 1px solid #736252 !important;
              border-radius: 3px !important;
              cursor: pointer !important;
              font-size: 14px !important;
              font-weight: bold !important;
              display: inline-block !important;
              vertical-align: middle !important;
              z-index: 999999 !important;
            `;

            newBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              main();
            });

            // [출력]과 [닫기]를 감싸는 영역의 '맨 첫 번째(왼쪽)'에 주입
            btnContainer.insertBefore(newBtn, btnContainer.firstChild);
          }
        });
      });
    });
  }

  // 0.5초마다 팝업 출현을 지속적으로 체크
  setInterval(injectButton, 500);
})();
