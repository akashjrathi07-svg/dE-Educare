/* MBA-CET Hackathon page: college picker (QR / search / Others) and registration. Without JS the form still posts to admin-post.php. */
(function () {
	var form = document.querySelector('[data-hk-form]');
	if (!form) return;
	var box = form.querySelector('[data-hk-college]');
	var colleges = [];
	try { colleges = JSON.parse(box.getAttribute('data-colleges') || '[]'); } catch (e) {}
	var search = box.querySelector('[data-hk-search]'), list = box.querySelector('[data-hk-list]');
	var combo = box.querySelector('[data-hk-combo]'), locked = box.querySelector('[data-hk-locked]'), other = box.querySelector('[data-hk-other]');
	var params = new URLSearchParams(location.search);
	var chosen = null, viaQr = false, active = -1;
	var OTHER = { code: '', name: 'Others – my college is not listed' };

	function norm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
	function lock(c, qr) {
		chosen = c; viaQr = !!qr;
		locked.querySelector('[data-hk-locked-name]').textContent = c.name;
		locked.querySelector('[data-hk-locked-code]').textContent = (c.city ? c.city + ' · ' : '') + c.code;
		locked.hidden = false; combo.hidden = true; other.hidden = true; close();
	}
	function unlock() { chosen = null; viaQr = false; locked.hidden = true; combo.hidden = false; search.value = ''; search.focus(); }
	function pickOther() {
		chosen = OTHER; other.hidden = false; search.value = OTHER.name; close();
		var i = other.querySelector('input'); if (search.dataset.typed && !i.value) i.value = search.dataset.typed; i.focus();
	}
	function close() { list.hidden = true; search.setAttribute('aria-expanded', 'false'); active = -1; }
	function render() {
		var q = norm(search.value), words = q.split(' ').filter(Boolean);
		var hits = colleges.filter(function (c) { var t = norm(c.name + ' ' + (c.city || '') + ' ' + c.code); return words.every(function (w) { return t.indexOf(w) > -1; }); }).slice(0, 8);
		list.innerHTML = '';
		hits.concat([OTHER]).forEach(function (c, i) {
			var li = document.createElement('li');
			li.setAttribute('role', 'option'); li.id = 'de-hk-o' + i; li.dataset.i = i;
			li.className = c === OTHER ? 'is-other' : '';
			li.innerHTML = '<b></b>' + (c.city ? '<small></small>' : '');
			li.querySelector('b').textContent = c.name; if (c.city) li.querySelector('small').textContent = c.city;
			li.addEventListener('mousedown', function (e) { e.preventDefault(); c === OTHER ? pickOther() : lock(c, false); });
			list.appendChild(li);
		});
		list._items = hits.concat([OTHER]);
		list.hidden = false; search.setAttribute('aria-expanded', 'true');
	}
	if (!colleges.length) { // No partner colleges yet: a plain text box.
		search.addEventListener('input', function () { chosen = OTHER; other.querySelector('input').value = search.value; });
	} else {
		search.addEventListener('focus', render);
		search.addEventListener('input', function () { chosen = null; other.hidden = true; search.dataset.typed = search.value; render(); });
		search.addEventListener('blur', function () { setTimeout(close, 120); });
		search.addEventListener('keydown', function (e) {
			var items = list._items || [];
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) render(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; }
			else if (e.key === 'Enter' && !list.hidden && active > -1) { e.preventDefault(); var c = items[active]; c === OTHER ? pickOther() : lock(c, false); return; }
			else if (e.key === 'Escape') { close(); return; } else return;
			[].forEach.call(list.children, function (li, i) { li.classList.toggle('is-active', i === active); });
			search.setAttribute('aria-activedescendant', active > -1 ? 'de-hk-o' + active : '');
		});
	}
	box.querySelector('[data-hk-change]').addEventListener('click', unlock);
	var code = box.getAttribute('data-code');
	colleges.forEach(function (c) { if (c.code === code) lock(c, true); });

	// Where the student came from: college QR, a referral link, a coaching class or an online ad.
	function source() {
		var src = (params.get('src') || '').toLowerCase();
		if (['class', 'online', 'referral'].indexOf(src) > -1) return src;
		if (params.get('ref')) return 'referral';
		if (viaQr) return 'qr';
		if (/cpc|paid|ads?|social/.test((params.get('utm_medium') || '').toLowerCase()) || params.get('gclid') || params.get('fbclid')) return 'online';
		return 'website';
	}

	var err = form.querySelector('[data-hk-err]'), btn = form.querySelector('[data-hk-submit]');
	function fail(m, el) { err.textContent = m; err.hidden = false; if (el) el.focus(); }
	form.addEventListener('submit', function (e) {
		e.preventDefault(); err.hidden = true;
		var f = form.elements, phone = (f.hk_phone.value || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
		if (f.hk_name.value.trim().length < 2) return fail('Please enter your full name.', f.hk_name);
		if (!/^[6-9]\d{9}$/.test(phone)) return fail('Please enter a valid 10-digit mobile number.', f.hk_phone);
		if (!/^\S+@\S+\.\S+$/.test(f.hk_email.value.trim())) return fail('Please enter a valid email address.', f.hk_email);
		var collegeName = chosen && chosen !== OTHER ? chosen.name : (f.hk_college_other.value || '').trim();
		if (!chosen && !colleges.length) collegeName = search.value.trim();
		if (!collegeName || collegeName.length < 3) return fail('Please choose your college, or pick Others and type its name.', chosen === OTHER ? f.hk_college_other : search);
		if (!f.hk_degree.value) return fail('Please choose your degree.', f.hk_degree);
		if (!f.hk_year.value) return fail('Please choose your year.', f.hk_year);
		if (!f.hk_consent.checked) return fail('Please tick the box to get your results and updates on WhatsApp.', f.hk_consent);
		var body = {
			name: f.hk_name.value.trim(), phone: phone, email: f.hk_email.value.trim(),
			college_code: chosen && chosen.code ? chosen.code : '', college_name: collegeName,
			degree: f.hk_degree.value, year: f.hk_year.value, cet27: (form.querySelector('[name=hk_cet27]:checked') || {}).value || 'Yes',
			other_exams: [].map.call(form.querySelectorAll('[name="hk_exams[]"]:checked'), function (x) { return x.value; }),
			consent: true, source: source(), ref: (params.get('ref') || '').slice(0, 80), website: f.website.value
		};
		// Same values in the hidden fields, so the plain form post works if the request below cannot be made.
		form.querySelector('[data-hk-code]').value = body.college_code;
		form.querySelector('[data-hk-src]').value = body.source;
		form.querySelector('[data-hk-ref]').value = body.ref;
		if (chosen && chosen !== OTHER) f.hk_college_other.value = '';
		else if (!f.hk_college_other.value) f.hk_college_other.value = collegeName;
		btn.disabled = true; btn.textContent = 'Registering…';
		var gotReply = false;
		fetch(form.getAttribute('data-url'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
			.then(function (r) { gotReply = true; return r.json(); })
			.then(function (r) {
				if (!r || !r.ok) throw new Error((r && r.error) || 'Please try again.');
				if (window.fbq) fbq('track', 'CompleteRegistration', { content_name: 'MBA-CET Hackathon 2027' });
				if (window.gtag) gtag('event', 'sign_up', { method: 'hackathon' });
				form.querySelector('[data-hk-fields]').hidden = true;
				var done = form.querySelector('[data-hk-done]'); done.hidden = false;
				done.querySelector('[data-hk-done-msg]').textContent = (r.again ? 'Your details are updated. ' : '') + 'See you at the hackathon, ' + body.name.split(' ')[0] + (r.college ? ' from ' + r.college : '') + '.';
				var share = form.getAttribute('data-share') + '?ref=' + encodeURIComponent(body.name.split(' ')[0] + ' ' + phone.slice(-4)) + (chosen && chosen.code ? '&college=' + chosen.code : '');
				done.querySelector('[data-hk-wa]').href = 'https://wa.me/?text=' + encodeURIComponent('I just registered for the free De Educare MBA-CET Hackathon 2027: 4 full CET mocks, mentorship, a free test series and scholarships. Register here: ' + share);
				if (r.next) {
					done.querySelector('[data-hk-login]').href = r.next;
					done.querySelector('[data-hk-done-next]').textContent = r.newAccount ? 'Your DE Educare account is ready. Taking you to your portal…' : 'You already have a DE Educare account: sign in with the OTP on your mobile. Taking you there…';
					setTimeout(function () { location.href = r.next; }, 1400);
				}
				done.focus();
			})
			.catch(function (x) {
				// No reply at all (blocked or offline): send the form the plain way instead.
				if (!gotReply) { form.submit(); return; }
				fail(x.message || 'Please try again.'); btn.disabled = false; btn.textContent = 'Register free';
			});
	});
})();
