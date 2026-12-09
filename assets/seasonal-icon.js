function isChristmasIconSeason(today) {
 const parts=new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Madrid',month:'numeric',day:'numeric'
 }).formatToParts(today);
 const month=Number(parts.find(part=>part.type==='month')?.value);
 const day=Number(parts.find(part=>part.type==='day')?.value);
 return month===12 || (month===1 && day<=6);
}

if(isChristmasIconSeason(new Date())){
 for(const link of document.querySelectorAll('link[rel="apple-touch-icon"]')){
  link.href='assets/images/branding/app-icon-navidad.png?v=2';
 }
}
