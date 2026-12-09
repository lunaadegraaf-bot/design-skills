import { Route, Routes } from 'react-router-dom'
import { DayPage } from './pages/DayPage'
import { AddPage } from './pages/AddPage'
import { ProductPage } from './pages/ProductPage'
import { CustomFoodPage } from './pages/CustomFoodPage'
import { RecipeEditor } from './pages/RecipeEditor'
import { QuickAddPage } from './pages/QuickAddPage'
import { NutrientPage } from './pages/NutrientPage'

export function NutritionPage() {
  return (
    <Routes>
      <Route index element={<DayPage />} />
      <Route path="toevoegen" element={<AddPage />} />
      <Route path="product/:id" element={<ProductPage />} />
      <Route path="eigen/:id" element={<CustomFoodPage />} />
      <Route path="maaltijd/:id" element={<RecipeEditor />} />
      <Route path="snel" element={<QuickAddPage />} />
      <Route path="stof/:key" element={<NutrientPage />} />
    </Routes>
  )
}
