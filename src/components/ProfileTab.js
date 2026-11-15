import { syncNow } from '../services/dataService'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View, TouchableOpacity } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import Input from './ui/Input'
import Button from './ui/Button'
import UpiCard from './UpiCard'
import BackupCard from './BackupCard'
import { radius } from '../theme/colors'
import { useTheme, useThemedStyles } from '../theme/ThemeContext'
import { useT, LANGS } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { updateProfileName, updatePassword, sendPhoneOtp, verifyPhoneOtp, logout, authErrorMessage, uploadProfilePhoto, deleteProfilePhoto, setActiveMode } from '../services/authService'
import ItemsCard from './ItemsCard'
import SecurityCard from './SecurityCard'
import DataSafetyCard from './DataSafetyCard'
import DeleteAccountCard from './DeleteAccountCard'
import NotifyCard from './NotifyCard'
import QrModal from './QrModal'
import PermissionsCard from './PermissionsCard'
import { businessLabel } from '../data/catalog'
import Constants from 'expo-constants'
import Avatar from './Avatar'
import Icon from './Icon'
import { usePopup } from './Popup'
import { nameIssue, phoneIssue, otpIssue, passwordIssue, digitsOnly, completeness } from '../utils/profileValidation'

const RESEND_SECONDS = 30

// Defined at module level on purpose: a component declared inside render gets a new identity on every keystroke,
// which remounts its TextInputs and closes the keyboard after each character.
function Row({ id, title, sub, last, open, onToggle, error, children }) {
  const { styles } = useThemedStyles(makeStyles)
  const isOpen = open === id
  return <View style={[styles.rowWrap, !last && styles.rowDivider]}>
    <TouchableOpacity onPress={() => onToggle(id)} style={styles.rowHead} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}>
      <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{title}</Text>{sub ? <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text> : null}</View>
      <Text style={styles.chev}>{isOpen ? '⌄' : '›'}</Text>
    </TouchableOpacity>
    {isOpen ? <View style={styles.rowBody}>{error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}{children}</View> : null}
  </View>
}
function Group({ title, children }) {
  const { styles } = useThemedStyles(makeStyles)
  return <View><Text style={styles.groupTitle}>{title}</Text><View style={styles.group}>{children}</View></View>
}

export default function ProfileTab({pending=0,summary=null,onSaveUpi,onData,onToast,onNotifyChanged,collectGap,onCollectGap,onShowGuide}) {
 const {colors,styles}=useThemedStyles(makeStyles)
 const {mode,setMode,accent,setAccent}=useTheme()
 const {lang,setLang,tr}=useT()
 const {user}=useAuth()
 const popup=usePopup()
 const [name,setName]=useState(user?.name||'')
 const [oldPassword,setOldPassword]=useState('')
 const [newPassword,setNewPassword]=useState('')
 const [confirmPassword,setConfirmPassword]=useState('')
 const [phone,setPhone]=useState('')
 const [otp,setOtp]=useState('')
 const [devOtp,setDevOtp]=useState('')
 const [phoneStep,setPhoneStep]=useState('idle') // idle | enter | otp
 const [cooldown,setCooldown]=useState(0)
 const [busy,setBusy]=useState(false)
 const [photoBusy,setPhotoBusy]=useState(false)
 const [error,setError]=useState('')
 const [rowError,setRowError]=useState({id:'',msg:''})
 const [showQr,setShowQr]=useState(false)
 const [open,setOpen]=useState(null)
 const busyRef=useRef(false)
 const toggle=(k)=>{setOpen((o)=>o===k?null:k);setRowError({id:'',msg:''});setError('')}
 useEffect(()=>{ setName(user?.name||'') },[user?.name])
 useEffect(()=>{ if(cooldown<=0)return undefined; const t=setTimeout(()=>setCooldown((c)=>c-1),1000); return ()=>clearTimeout(t) },[cooldown])
 const needOldPassword=Boolean(user?.email) // mobile-OTP accounts may never have set a password; the server then skips the check
 const accents=[['green',tr('accentGreen')],['teal',tr('accentTeal')],['blue',tr('accentBlue')],['purple',tr('accentPurple')],['rose',tr('accentRose')],['orange',tr('accentOrange')]]
 const current=user?.activeMode||user?.role||'seller'
 const isSeller=current==='seller'
 const modeName=(m)=>m==='seller'?tr('workspaceSeller').split(' ')[0]:tr('workspaceBuyer').split(' ')[0]
 async function switchWorkspace(k){
   if(k===current||busy)return
   const yes=await popup.confirm({icon:'swap-horizontal',title:tr('switchConfirmTitle'),message:tr('switchConfirmMsg',{from:modeName(current),to:modeName(k)}),confirmText:tr('switchConfirmBtn')})
   if(!yes)return
   setBusy(true);setError('')
   try{ if(current==='seller'){try{await syncNow()}catch(e){/* offline: entries stay on the phone */}} await setActiveMode(k); onToast?.(tr('switchActiveToast',{mode:modeName(k)})) }
   catch(e){setError(authErrorMessage(e))}
   finally{setBusy(false)}
 }
 async function choosePhoto(source) {
   try {
     setPhotoBusy(true)
     let result
     if (source === 'camera') {
       const permission = await ImagePicker.requestCameraPermissionsAsync()
       if (!permission.granted) { popup.notify({ tone: 'warn', icon: 'camera', title: tr('cameraPermissionTitle'), message: tr('cameraPermission') }); return }
       result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 1 })
     } else {
       const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
       if (!permission.granted) { popup.notify({ tone: 'warn', icon: 'image', title: tr('galleryPermissionTitle'), message: tr('galleryPermission') }); return }
       result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 })
     }
     if (result.canceled || !result.assets?.[0]?.uri) return
     const optimized = await ImageManipulator.manipulateAsync(result.assets[0].uri, [{ resize: { width: 256, height: 256 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true })
     if (!optimized.base64) throw new Error(tr('photoProcessError'))
     if (optimized.base64.length > 82000) throw new Error(tr('photoTooLarge'))
     await uploadProfilePhoto(optimized.base64)
     onToast?.(tr('photoSaved'))
   } catch (e) { setError(e.message || tr('photoUploadError')) }
   finally { setPhotoBusy(false) }
 }
 async function photoOptions() {
   const pick = await popup.choose({
     icon: 'camera',
     title: tr('profilePhoto'),
     message: tr('choosePhoto'),
     options: [
       { key: 'gallery', label: tr('gallery'), icon: 'image' },
       { key: 'camera', label: tr('camera'), icon: 'camera' },
       ...(user?.hasPhoto ? [{ key: 'remove', label: tr('removePhoto'), icon: 'trash', tone: 'danger' }] : [])
     ]
   })
   if (pick === 'gallery' || pick === 'camera') choosePhoto(pick)
   else if (pick === 'remove') run(async () => { await deleteProfilePhoto() }, tr('photoRemoved'))
 }
 async function run(fn, success, rowId='') {
   if(busyRef.current)return false
   busyRef.current=true
   setBusy(true);setError('');setRowError({id:'',msg:''})
   try { await fn(); if(success) onToast?.(success); return true }
   catch(e){ const msg=authErrorMessage(e); if(rowId) setRowError({id:rowId,msg}); else setError(msg); return false }
   finally{busyRef.current=false;setBusy(false)}
 }
 const fail=(rowId,key)=>setRowError({id:rowId,msg:tr(key)})
 const errFor=(id)=>rowError.id===id?rowError.msg:''
 function saveName(){
   const issue=nameIssue(name,user?.name); if(issue){fail('personal',issue);return}
   run(async()=>{const u=await updateProfileName(name.trim());setName(u.name)},tr('saved'),'personal')
 }
 function startPhone(){setPhone('');setOtp('');setDevOtp('');setPhoneStep('enter');setRowError({id:'',msg:''})}
 async function sendOtpCode(){
   const issue=phoneIssue(phone,user?.phone); if(issue){fail('mobile',issue);return}
   const ok=await run(async()=>{const r=await sendPhoneOtp(phone);setDevOtp(r?.devOtp||'');setOtp('')},'','mobile')
   if(ok){setPhoneStep('otp');setCooldown(RESEND_SECONDS)}
 }
 async function confirmOtpCode(){
   const issue=otpIssue(otp); if(issue){fail('mobile',issue);return}
   const ok=await run(async()=>{await verifyPhoneOtp(phone,otp)},tr('mobileSaved'),'mobile')
   if(ok){setPhoneStep('idle');setOtp('');setDevOtp('');setOpen(null)}
 }
 async function changePassword(){
   const issue=passwordIssue(oldPassword,newPassword,confirmPassword,needOldPassword); if(issue){fail('password',issue);return}
   const yes=await popup.confirm({tone:'danger',icon:'logout',title:tr('passwordConfirmTitle'),message:tr('passwordConfirmMsg'),confirmText:tr('passwordConfirmBtn')})
   if(!yes)return
   // updatePassword() logs this device out on success, which closes this screen.
   run(async()=>{await updatePassword(oldPassword,newPassword);setOldPassword('');setNewPassword('');setConfirmPassword('')},'','password')
 }
 const role = isSeller ? (user?.businessType ? businessLabel(user.businessType, lang) : tr('workspaceSeller')) : tr('workspaceBuyer')
 const completion=completeness([
   {key:'pfMissingPhoto',done:Boolean(user?.hasPhoto)},
   {key:'pfMissingPhone',done:Boolean(user?.phone)},
   ...(isSeller?[{key:'pfMissingUpi',done:Boolean(user?.upiId)},{key:'pfMissingBusiness',done:Boolean(user?.businessType)}]:[])
 ])
 const rp={open,onToggle:toggle}
 return <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
  <View style={[styles.group, styles.hero]}>
   <TouchableOpacity onPress={photoOptions} disabled={photoBusy} style={styles.photoTap} accessibilityLabel={tr('changePhoto')}>
    <View><Avatar name={user?.name} userId={user?.id} hasPhoto={user?.hasPhoto} photoVersion={user?.photoVersion} size={72}/><View style={[styles.cameraBadge,{backgroundColor: colors.brand}]}><Icon name="camera" size={13} color="#FFFFFF" cut={colors.milk} /></View></View>
    <View style={{flex:1,marginLeft:14}}>
     <Text style={styles.heroName} numberOfLines={1}>{user?.name || tr('profile')}</Text>
     <Text style={styles.rowSub} numberOfLines={1}>{user?.email || (user?.phone ? '+91 '+user.phone : '')}</Text>
     <Text style={styles.roleChip}>{role}</Text>
     <Text style={styles.photoAction}>{photoBusy ? tr('photoUploading') : tr('changePhoto')}</Text>
    </View>
   </TouchableOpacity>
   <View style={styles.separator}/>
   <Text style={styles.rowTitle}>{completion.missing.length?tr('pfComplete',{percent:completion.percent}):tr('pfCompleteAll')}</Text>
   <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:completion.percent}}><View style={[styles.barFill,{width:`${completion.percent}%`}]}/></View>
   {completion.missing.length?<Text style={styles.rowSub}>{completion.missing.map((k)=>tr(k)).join(' · ')}</Text>:null}
   <View style={styles.separator}/>
   <Text style={styles.rowTitle}>{tr('workspaceTitle')}</Text>
   <Text style={[styles.rowSub,{marginBottom:10}]}>{tr('workspaceHelp')}</Text>
   <View style={styles.seg}>
    {[['seller',tr('workspaceSeller')],['buyer',tr('workspaceBuyer')]].map(([k,label])=><TouchableOpacity key={k} disabled={busy} onPress={()=>switchWorkspace(k)} style={[styles.segBtn,current===k&&styles.segOn]} accessibilityRole="button" accessibilityState={{selected: current===k}}><Text style={[styles.segText,current===k&&styles.segTextOn]} numberOfLines={1}>{label}</Text></TouchableOpacity>)}
   </View>
  </View>
  {error ? <Text style={styles.error}>{error}</Text>:null}

  <Group title={tr('grpAccount')}>
   <Row {...rp} id="personal" title={tr('rowPersonal')} sub={user?.name} error={errFor('personal')}>
    <Input label={tr('name')} value={name} onChangeText={setName} placeholder={tr('name')} maxLength={60} autoCapitalize="words" returnKeyType="done" onSubmitEditing={saveName} />
    <Button title={busy?tr('pfSaving'):tr('save')} icon="checkmark" loading={busy} disabled={busy} onPress={saveName}/>
   </Row>
   <Row {...rp} id="mobile" title={tr('rowMobile')} sub={user?.phone ? '+91 '+user.phone : tr('noPhone')} error={errFor('mobile')}>
    {phoneStep==='idle' ? <Button title={user?.phone ? tr('changeAction2') : tr('addPhone')} variant="ghost" onPress={startPhone}/> : null}
    {phoneStep==='enter' ? <>
     <Input label={tr('phone')} value={phone} onChangeText={(v)=>setPhone(digitsOnly(v))} keyboardType="number-pad" maxLength={10} prefix="+91" placeholder="98XXXXXXXX" returnKeyType="done" onSubmitEditing={sendOtpCode}/>
     <Button title={tr('sendOtp')} loading={busy} disabled={busy} onPress={sendOtpCode}/>
     <Button title={tr('cancel')} variant="ghost" onPress={()=>{setPhoneStep('idle');setRowError({id:'',msg:''})}} style={{marginTop:8}}/>
    </> : null}
    {phoneStep==='otp' ? <>
     <Text style={[styles.rowSub,{marginBottom:10}]}>{tr('otpSentTo',{phone})}</Text>
     <Input label={tr('otpLabel')} value={otp} onChangeText={(v)=>setOtp(digitsOnly(v,6))} keyboardType="number-pad" maxLength={6} placeholder={tr('otpPlaceholder')} textContentType="oneTimeCode" autoComplete="sms-otp" returnKeyType="done" onSubmitEditing={confirmOtpCode}/>
     {devOtp ? <Text style={styles.rowSub}>{tr('testOtpLabel',{code:devOtp})}</Text> : null}
     <Button title={tr('verify')} loading={busy} disabled={busy} onPress={confirmOtpCode}/>
     <View style={styles.otpActions}>
      <TouchableOpacity disabled={cooldown>0||busy} onPress={sendOtpCode} accessibilityRole="button"><Text style={[styles.link,(cooldown>0||busy)&&styles.linkOff]}>{cooldown>0?tr('resendIn',{s:cooldown}):tr('resendOtp')}</Text></TouchableOpacity>
      <TouchableOpacity onPress={()=>{setPhoneStep('enter');setOtp('');setRowError({id:'',msg:''})}} accessibilityRole="button"><Text style={styles.link}>{tr('changeNumber')}</Text></TouchableOpacity>
     </View>
    </> : null}
   </Row>
   <Row {...rp} id="password" title={tr('rowPassword')} last error={errFor('password')}>
    <Text style={[styles.rowSub,{marginBottom:10}]}>{tr('passwordLogoutNote')}</Text>
    <Input label={tr('oldPassword')} value={oldPassword} onChangeText={setOldPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="••••••"/>
    <Input label={tr('newPassword')} value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={64} placeholder={tr('passwordMinHint')}/>
    <Input label={tr('confirmPassword')} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={64} placeholder="••••••" returnKeyType="done" onSubmitEditing={changePassword}/>
    <Button title={tr('passwordConfirmBtn')} loading={busy} disabled={busy} onPress={changePassword}/>
   </Row>
  </Group>

  {isSeller ? <Group title={tr('grpBusiness')}>
   <Row {...rp} id="upi" title={tr('rowPayments')} sub={user?.upiId || ''}>
    <UpiCard upiId={user?.upiId} onSave={onSaveUpi}/>
    {user?.upiId ? <Button title={tr('showMyQr')} variant="ghost" onPress={()=>setShowQr(true)} style={{marginTop:12}}/> : null}
   </Row>
   <Row {...rp} id="items" title={tr('rowItems')}><ItemsCard onToast={onToast}/></Row>
   <Row {...rp} id="notify" title={tr('rowReminders')} last><NotifyCard onToast={onToast} onChanged={onNotifyChanged} gap={collectGap} onGap={onCollectGap}/></Row>
  </Group> : null}

  <Group title={tr('grpPrefs')}>
   <Row {...rp} id="guide" title={tr('rowGuide')} sub={tr('guideProfileSub')}>
    <Text style={styles.rowSub}>{tr('guideProfileHelp')}</Text>
    <Button title={tr('guideOpenBtn')} variant="ghost" onPress={()=>onShowGuide&&onShowGuide()} style={{marginTop:12}}/>
   </Row>
   <Row {...rp} id="lang" title={tr('rowLanguage')} sub={LANGS.find(x=>x.key===lang)?.label}>
    <View style={styles.row}>{LANGS.map(x=><TouchableOpacity key={x.key} onPress={()=>setLang(x.key)} style={[styles.choice,lang===x.key&&styles.selected]} accessibilityRole="button"><Text style={[styles.choiceText,lang===x.key&&styles.choiceTextOn]}>{x.label}</Text></TouchableOpacity>)}</View>
   </Row>
   <Row {...rp} id="theme" title={tr('rowAppearance')} sub={`${mode==='system'?'System':mode==='dark'?tr('dark'):tr('light')} · ${accents.find(a=>a[0]===accent)?.[1]||''}`} last>
    <Text style={styles.rowSub}>{tr('theme')}</Text>
    <View style={styles.row}>{[['light',tr('light')],['dark',tr('dark')],['system','System']].map(([k,v])=><TouchableOpacity key={k} onPress={()=>setMode(k)} style={[styles.choice,mode===k&&styles.selected]} accessibilityRole="button"><Text style={[styles.choiceText,mode===k&&styles.choiceTextOn]}>{v}</Text></TouchableOpacity>)}</View>
    <Text style={styles.rowSub}>{tr('accent')}</Text>
    <View style={styles.row}>{accents.map(([k,v])=><TouchableOpacity key={k} onPress={()=>setAccent(k)} style={[styles.choice,accent===k&&styles.selected]} accessibilityRole="button"><Text style={[styles.choiceText,accent===k&&styles.choiceTextOn]}>{v}</Text></TouchableOpacity>)}</View>
   </Row>
  </Group>

  <Group title={tr('grpSecurity')}>
   <Row {...rp} id="lock" title={tr('rowAppLock')}><SecurityCard onToast={onToast}/></Row>
   {isSeller ? <Row {...rp} id="backup" title={tr('rowBackup')}><BackupCard onData={onData} onToast={onToast}/></Row> : null}
   <Row {...rp} id="perm" title={tr('rowPermissions')}><PermissionsCard/></Row>
   <Row {...rp} id="privacy" title={tr('rowPrivacy')}><DataSafetyCard onToast={onToast}/></Row>
   <Row {...rp} id="danger" title={tr('rowDanger')} last><DeleteAccountCard customers={summary?.customers||0} pending={pending}/></Row>
  </Group>

  <Group title={tr('grpAbout')}>
   <Row {...rp} id="about" title={tr('rowAbout')} sub={tr('aboutVersion',{v:Constants.expoConfig?.version||''})} last>
    <Text style={styles.rowSub}>{tr('aboutText')}</Text>
    <Button title={tr('guideOpenBtn')} variant="ghost" onPress={()=>onShowGuide&&onShowGuide()} style={{marginTop:12}}/>
   </Row>
  </Group>

  <QrModal visible={showQr} onClose={()=>setShowQr(false)} upiId={user?.upiId} name={user?.name}/>
  <Button title={tr('logout')} variant="ghost" icon="logout" onPress={async()=>{if(await popup.confirm({tone:'danger',icon:'logout',title:tr('logout'),message:tr('pfLogoutMsg'),confirmText:tr('logout')}))logout()}}/>
 </ScrollView>
}
function makeStyles(c){return StyleSheet.create({
 wrap:{paddingBottom:28,gap:16},
 group:{backgroundColor:c.panel,borderColor:c.line,borderWidth:1,borderRadius:radius.lg,overflow:'hidden'},
 hero:{padding:16},
 groupTitle:{fontSize:12,fontWeight:'800',color:c.inkSoft,letterSpacing:0.6,textTransform:'uppercase',marginBottom:8,marginLeft:6},
 photoTap:{flexDirection:'row',alignItems:'center'},
 cameraBadge:{position:'absolute',right:-2,bottom:-2,width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:c.panel},
 heroName:{fontSize:18,fontWeight:'800',color:c.ink},
 roleChip:{alignSelf:'flex-start',marginTop:6,fontSize:11,fontWeight:'800',color:c.milkDark,backgroundColor:c.milkLight,borderRadius:10,paddingHorizontal:8,paddingVertical:3,overflow:'hidden'},
 photoAction:{color:c.milk,fontSize:12,fontWeight:'700',marginTop:6},
 separator:{height:1,backgroundColor:c.line,marginVertical:14},
 seg:{flexDirection:'row',backgroundColor:c.milkLight,borderRadius:radius.md,padding:4,gap:4},
 segBtn:{flex:1,paddingVertical:10,borderRadius:radius.sm,alignItems:'center',justifyContent:'center'},
 segOn:{backgroundColor: c.brand},
 segText:{color:c.inkSoft,fontWeight:'700',fontSize:13},
 segTextOn:{color:c.onMilk||'#FFFFFF'},
 rowWrap:{paddingHorizontal:16},
 rowDivider:{borderBottomWidth:1,borderBottomColor:c.line},
 rowHead:{flexDirection:'row',alignItems:'center',minHeight:54,paddingVertical:10,gap:10},
 rowTitle:{fontSize:15,fontWeight:'700',color:c.ink},
 rowSub:{fontSize:12,color:c.inkSoft,marginTop:2},
 chev:{fontSize:22,color:c.inkSoft,width:20,textAlign:'center'},
 rowBody:{paddingBottom:16},
 row:{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:10},
 choice:{overflow:'hidden',borderWidth:1,borderColor:c.line,borderRadius:10,paddingVertical:10,paddingHorizontal:14,minHeight:44,justifyContent:'center'},
 choiceText:{color:c.ink,fontWeight:'600',fontSize:14},choiceTextOn:{color:c.milkDark},
 selected:{backgroundColor:c.milkLight,borderColor:c.milk},
 bar:{height:6,borderRadius:3,backgroundColor:c.milkLight,marginVertical:8,overflow:'hidden'},
 barFill:{height:6,borderRadius:3,backgroundColor:c.brand},
 otpActions:{flexDirection:'row',justifyContent:'space-between',marginTop:12},
 link:{color:c.milk,fontWeight:'700',fontSize:13,paddingVertical:6},
 linkOff:{color:c.inkSoft},
 error:{color:c.alert,marginBottom:10,backgroundColor:c.alertLight,padding:10,borderRadius:radius.md}
})}
