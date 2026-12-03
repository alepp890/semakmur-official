/* Built-in immutable assets and manifest. Uploads live in the server registry. */
(function(){
 const fields=[
 ['title','Tajuk',178,100,406,65,23,13,'#102a72',700,'right',true],
 ['date','Tarikh',94.5,178.5,102,33,10.5,8,'#292929',700,'left',true],
 ['day','Hari',277,178.5,111.5,33,10.5,8,'#292929',700,'left',true],
 ['time','Masa',474,178.5,107,33,10.5,8,'#292929',700,'left',true],
 ['location','Lokasi',95,224.5,102,33,10.5,8,'#292929',700,'left',true],
 ['target','Sasaran',299,224.5,89.5,33,10.5,8,'#292929',700,'left',true],
 ['visitor','Pelawat',486,224.5,95,33,10.5,8,'#292929',700,'left',true],
 ['visitorCategory','Kategori pelawat',242,273.3,337,12.5,10.5,8,'#292929',700,'left',false],
 ['visitorName','Nama pelawat',270.5,286.3,309,12.5,10.5,8,'#292929',700,'left',false],
 ['objective','Objektif',29.3,356.1,296.5,77,9,8.5,'#ffffff',400,'left',false],
 ['strength','Kekuatan',29.3,484.7,242,79,9,8.5,'#ffffff',400,'left',false],
 ['improve','Penambahbaikan',29.3,613.7,240,77,9,8.5,'#ffffff',400,'left',false],
 ['owner','Pelapor',16.7,724.2,180,12,9,7.5,'#ffffff',400,'left',false],
 ['reported','Tarikh / masa lapor',16.7,736.2,180,11.8,9,8,'#dce8f8',400,'left',false],
 ['reviewer','GPK',16.7,777.2,180,12,9,7.5,'#ffffff',400,'left',false],
 ['reviewed','Tarikh / masa semak',16.7,789.2,180,11.8,9,8,'#dce8f8',400,'left',false],
 ['approver','GB',212.7,777.2,194,12,9,7.5,'#ffffff',400,'left',false],
 ['approved','Tarikh / masa sah',212.7,789.2,194,11.8,9,8,'#dce8f8',400,'left',false],
 ['status','Status',159,160,421,10,8,8,'#a11d2c',700,'right',false]
 ].map(([key,label,x,y,w,h,max,min,color,weight,align,centerY])=>({key,label,x,y,w,h,max,min,color,weight,align,centerY}));
 const polygons=[
 [[438.93,312.29],[507.34,351.4],[507.34,431.11],[438.93,470.22],[370.51,431.11],[370.51,351.4]],
 [[356.06,436.07],[434.19,480.73],[434.19,571.76],[356.06,616.42],[277.94,571.76],[277.94,480.73]],
 [[522.8,436.07],[600.93,480.73],[600.93,571.76],[522.8,616.42],[444.68,571.76],[444.68,480.73]],
 [[440,581.32],[511.44,622.16],[511.44,705.4],[440,746.24],[368.56,705.4],[368.56,622.16]]
 ];
 const manifest={id:'Kurikulum-Canva-01',unit:'Kurikulum',label:'Kurikulum · Canva',revision:1,art:'templates/Fi-OPR-Canva-Kurikulum-r1.png?v=1',fields,polygons};
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 globalThis.FiOPRBuiltin=freeze(manifest);
 if(typeof module!=='undefined'&&module.exports)module.exports=manifest;
})();
