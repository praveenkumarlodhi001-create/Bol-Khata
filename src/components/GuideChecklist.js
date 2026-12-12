import { useEffect, useMemo, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Icon from './Icon'
import { useT } from '../i18n'
import { useThemedStyles } from '../theme/ThemeContext'
import { radius } from '../theme/colors'
import { getGuideChecklistStatus, normalizeGuideState } from '../utils/guide'

// Checklist completion is derived from actual account data. Only collapse preference is stored in vk_guide.
export default function GuideChecklist({ customers = [], summary = {}, upiId = '', reminded = false, backupDone = false, onAction }) {
 const { tr } = useT(); const { colors } = useThemedStyles(() => ({}))
 const [hidden, setHidden] = useState(false)
 const [showCongrats, setShowCongrats] = useState(false)
 const [guideState, setGuideState] = useState({ checklistHidden: false, congratsShown: false })
 const [ready, setReady] = useState(false)
 useEffect(() => { AsyncStorage.getItem('vk_guide').then((v) => { const x = normalizeGuideState(v); setGuideState(x); setHidden(x.checklistHidden); setReady(true) }).catch(() => setReady(true)) }, [])
 const tasks = useMemo(() => {
  const status = getGuideChecklistStatus({ customers, summary, reminded, upiId, backupDone })
  return [['customer', tr('guideCustomer'), status.customer], ['entry', tr('guideEntry'), status.entry], ['reminder', tr('guideReminder'), status.reminder], ['upi', tr('guideUpi'), status.upi], ['backup', tr('guideBackup'), status.backup]]
 }, [customers, summary, reminded, upiId, backupDone, tr])
 const done = tasks.filter((x) => x[2]).length
 useEffect(() => { if (!ready || done !== 5 || guideState.congratsShown) return undefined; setShowCongrats(true); AsyncStorage.setItem('vk_guide', JSON.stringify({ ...guideState, congratsShown: true })).then(() => setGuideState((v) => ({ ...v, congratsShown: true }))).catch(() => {}); const timer = setTimeout(() => setShowCongrats(false), 4500); return () => clearTimeout(timer) }, [done, ready])
 if (!ready) return null
 if (done === 5 && showCongrats) return <View style={styles.done}><Icon name="checkmark-circle" size={19} color="#23845D"/><Text style={styles.doneText}>{tr('guideDone')}</Text></View>
 if (done === 5) return null
 if (hidden) return <TouchableOpacity onPress={() => setHidden(false)} accessibilityRole="button" accessibilityLabel={tr('guideStartTitle')} style={styles.reopen}><Text style={styles.reopenText}>{tr('guideStartTitle')}</Text><Icon name="chevron-down" size={18} color={colors?.milk || '#26715E'}/></TouchableOpacity>
 return <View style={[styles.card,{backgroundColor:colors?.panel||'#FFFFFF',borderColor:colors?.line||'#D8E4DE'}]}>
  <View style={styles.head}><View style={{flex:1}}><Text style={[styles.title,{color:colors?.ink||'#17372E'}]}>{tr('guideStartTitle')}</Text><Text style={[styles.sub,{color:colors?.inkSoft||'#63766E'}]}>{tr('guideStartSub')}</Text></View><TouchableOpacity onPress={async()=>{setHidden(true);const raw=await AsyncStorage.getItem('vk_guide');const next={...normalizeGuideState(raw),checklistHidden:true};setGuideState(next);await AsyncStorage.setItem('vk_guide',JSON.stringify(next))}} accessibilityRole="button" accessibilityLabel={tr('guideDismiss')}><Icon name="close" size={20} color={colors?.inkSoft||'#63766E'}/></TouchableOpacity></View>
  <Text style={[styles.progress,{color:colors?.milkDark||'#1F6654'}]}>{done}/5</Text>
  {tasks.map(([id,label,complete])=><View key={id} style={styles.task}><Icon name={complete?'checkmark-circle':'radio-button-off'} size={19} color={complete?'#23845D':(colors?.inkSoft||'#63766E')}/><Text style={[styles.taskText,{color:colors?.ink||'#17372E',textDecorationLine:complete?'line-through':'none'}]}>{label}</Text>{!complete?<TouchableOpacity onPress={()=>onAction?.(id)} accessibilityRole="button" accessibilityLabel={`${tr('guideDo')}: ${label}`}><Text style={[styles.action,{color:colors?.milkDark||'#1F6654'}]}>{tr('guideDo')}</Text></TouchableOpacity>:null}</View>)}
 </View>
}
const styles=StyleSheet.create({card:{borderWidth:1,borderRadius:radius?.lg||18,padding:14,marginBottom:14},head:{flexDirection:'row',alignItems:'flex-start',gap:10},title:{fontSize:18,fontWeight:'900'},sub:{fontSize:13,lineHeight:19,marginTop:3},progress:{fontSize:12,fontWeight:'800',marginTop:8,marginBottom:4},task:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:8},taskText:{flex:1,fontSize:14,lineHeight:20},action:{fontSize:13,fontWeight:'900'},done:{flexDirection:'row',alignItems:'center',gap:8,padding:12,marginBottom:12},doneText:{fontSize:13,fontWeight:'700',color:'#23845D',flex:1},reopen:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:12,marginBottom:12,borderRadius:12,backgroundColor:'#E6F2ED'},reopenText:{fontWeight:'800',color:'#1F6654'}})
