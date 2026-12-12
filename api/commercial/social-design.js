'use strict';
const BLACK='231F20',WHITE='FFFFFF';
const CIRCLE='M12 0C18.627 0 24 5.373 24 12C24 18.627 18.627 24 12 24C5.373 24 0 18.627 0 12C0 5.373 5.373 0 12 0Z';
const socials=[
 {name:'Facebook',url:'https://www.facebook.com/1528270507029002',handle:'EXENTIA Consulting Group',paths:[[WHITE,'M13.6 20V12.8H16L16.4 9.8H13.6V7.9Q13.6 6.4 15.1 6.4H16.6V3.7H14.2Q10.3 3.7 10.3 7.5V9.8H7.8V12.8H10.3V20Z']]},
 {name:'Instagram',url:'https://www.instagram.com/exentia.pe/',handle:'@exentia.pe',paths:[[WHITE,'M8 4H16Q20 4 20 8V16Q20 20 16 20H8Q4 20 4 16V8Q4 4 8 4Z'],[BLACK,'M8 5.7H16Q18.3 5.7 18.3 8V16Q18.3 18.3 16 18.3H8Q5.7 18.3 5.7 16V8Q5.7 5.7 8 5.7Z'],[WHITE,'M12 7.9C17.47 7.9 17.47 16.1 12 16.1C6.53 16.1 6.53 7.9 12 7.9Z'],[BLACK,'M12 9.6C15.2 9.6 15.2 14.4 12 14.4C8.8 14.4 8.8 9.6 12 9.6Z'],[WHITE,'M16.6 6.8C18.1 6.8 18.1 9.1 16.6 9.1C15.1 9.1 15.1 6.8 16.6 6.8Z']]},
 {name:'LinkedIn',url:'https://www.linkedin.com/company/exentiaperu/',handle:'EXENTIA Consulting Group',paths:[[WHITE,'M5 9H8.3V19H5Z M6.65 4.2C9.2 4.2 9.2 8 6.65 8C4.1 8 4.1 4.2 6.65 4.2Z M10.3 9H13.4V10.4Q14.5 8.7 16.6 8.7Q20 8.7 20 13V19H16.8V13.8Q16.8 11.5 15.2 11.5Q13.5 11.5 13.5 13.8V19H10.3Z']]},
 {name:'TikTok',url:'https://www.tiktok.com/@exentiaperu',handle:'@exentiaperu',paths:[[WHITE,'M13.6 3.8H16.6Q17 7.5 20 8V11Q18 11 16.6 9.8V15Q16.6 20.2 11.4 20.2Q6.2 20.2 6.2 15Q6.2 10 11.8 10.2V13.3Q9.3 13.1 9.3 15.1Q9.3 17.2 11.4 17.2Q13.6 17.2 13.6 14.9Z']]},
 {name:'WhatsApp',url:'https://wa.me/51936917107',handle:'+51 936 917 107',paths:[[WHITE,'M12 3.4C16.9 3.4 20.7 7.2 20.7 12C20.7 16.8 16.9 20.6 12 20.6C10.5 20.6 9.2 20.3 8 19.6L3.3 20.9L4.6 16.3C3.8 15 3.4 13.5 3.4 12C3.4 7.2 7.2 3.4 12 3.4Z'],[BLACK,'M12 4.9C8 4.9 4.9 8 4.9 12C4.9 13.5 5.4 14.8 6.2 16L5.4 18.7L8.2 17.9C9.4 18.7 10.7 19.1 12 19.1C16 19.1 19.2 15.9 19.2 12C19.2 8 16 4.9 12 4.9Z'],[WHITE,'M8.3 7.3Q7.5 7.1 7 8.1Q6.4 9.3 7.3 11.1Q9 14.6 12.8 16.4Q15 17.5 16.5 16.2Q17.2 15.6 17 14.6L14.4 13.3Q13.9 13.1 13.5 13.7L12.9 14.4Q11.1 13.6 9.8 12Q9.5 11.6 9.8 11.2L10.5 10.4Q10.8 10 10.5 9.4L9.6 7.6Q9.4 7.1 8.3 7.3Z']]}
];
const web={name:'exentia.pe',url:'https://exentia.pe/'},mail={name:'contacto@exentia.pe',url:'mailto:contacto@exentia.pe'};
function cards(){return socials.map((s,i)=>({...s,l:i===4?.2825:.055+(i%2)*.455,t:.355+Math.floor(i/2)*.17,w:.435,h:.145}));}
module.exports={BLACK,WHITE,CIRCLE,socials,cards,web,mail};
